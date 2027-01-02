from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Path, Query, Response
from fastapi.responses import FileResponse
from pypdfium2 import PdfiumError  # type: ignore[import-untyped]
from sqlalchemy import delete, func, or_, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from api.academics import Student
from api.auth import Db
from api.db import Course, LibraryBookmark, Passage, Resource, ResourceVersion, University
from api.library_processing import academic_file, highlight_regions, lesson_text, page_png

router = APIRouter()
AVAILABLE = ("published", "superseded")
FILE_HEADERS = {"X-Content-Type-Options": "nosniff"}
Ref = Annotated[int, Path(ge=1, le=2147483647)]
PageRef = Annotated[int, Path(ge=0, le=2147483647)]
Level = Literal["introductory", "intermediate", "advanced"]
Language = Literal["ar", "en"]
Kind = Literal["lecture", "book", "handout", "reference"]
Origin = Annotated[int, Query(ge=0, le=2147483647)]

resource_rows = (
    select(ResourceVersion, Course, University.name)
    .join(Resource, Resource.id == ResourceVersion.resource_id)
    .join(Course, Course.id == Resource.course_id)
    .outerjoin(University, University.id == ResourceVersion.institution_id)
)


def published_resources():
    return resource_rows.where(
        ResourceVersion.status == "published",
        ResourceVersion.approved_at.is_not(None),
        ResourceVersion.published_at.is_not(None),
        ~Course.archived,
    )


def version_ref(resource_id: int, version: int):
    return (ResourceVersion.resource_id == resource_id, ResourceVersion.version == version)


def version_view(version: ResourceVersion, course: Course, institution: str | None):
    return {
        "id": version.resource_id,
        "version": version.version,
        "title": version.title,
        "course_id": course.id,
        "course": course.title,
        "code": course.code,
        "institution": institution,
        "institution_id": version.institution_id,
        "attribution": version.attribution,
        "language": version.language,
        "level": version.level,
        "kind": version.kind,
        "external_url": version.external_url,
        "format": "pdf" if version.file_key else "link",
        "download": version.allow_download,
        "page_count": len(version.page_labels),
        "status": version.status,
    }


def passage_view(passage: Passage, version: ResourceVersion):
    return {
        "ordinal": passage.ordinal,
        "page": passage.page,
        "printed_label": version.page_labels[passage.page - 1],
        "chapter": passage.chapter,
        "topic": passage.topic,
        "lesson": passage.lesson,
    }


def require_page(version: ResourceVersion, page: int, *, bookmark: bool = False):
    if bookmark and version.file_key is None and page == 0:
        return
    if not 1 <= page <= len(version.page_labels):
        raise HTTPException(404, "source_unavailable")


def available_row(db: Session, resource_id: int, version: int):
    row = db.execute(
        resource_rows.where(
            *version_ref(resource_id, version),
            ResourceVersion.status.in_(AVAILABLE),
            ResourceVersion.approved_at.is_not(None),
            ResourceVersion.published_at.is_not(None),
        )
    ).one_or_none()
    if row is None:
        raise HTTPException(404, "source_unavailable")
    return row


def render_page(version: ResourceVersion, page: int) -> Response:
    require_page(version, page)
    assert version.file_key is not None
    try:
        png = page_png(version.file_key, page)
    except (PdfiumError, OSError, ValueError, IndexError, ZeroDivisionError):
        raise HTTPException(404, "source_unavailable")
    return Response(png, media_type="image/png", headers=FILE_HEADERS)


def text_match(q: str):
    return or_(
        func.replace(Passage.body, "\n", " ").icontains(q, autoescape=True),
        Passage.chapter.icontains(q, autoescape=True),
        Passage.topic.icontains(q, autoescape=True),
        Passage.lesson.icontains(q, autoescape=True),
    )


@router.get("/resources")
def search(
    db: Db,
    user: Student,
    q: Annotated[str, Query(max_length=160)] = "",
    course_id: Origin | None = None,
    institution_id: Origin | None = None,
    format: Literal["pdf", "link"] | None = None,
    kind: Kind | None = None,
    level: Level | None = None,
    language: Language | None = None,
    offset: Annotated[int, Query(ge=0, le=2147483647)] = 0,
):
    query = published_resources()
    for column, value in (
        (Resource.course_id, course_id),
        (ResourceVersion.level, level),
        (ResourceVersion.language, language),
        (ResourceVersion.kind, kind),
    ):
        if value is not None:
            query = query.where(column == value)
    if institution_id is not None:
        query = query.where(ResourceVersion.institution_id == (institution_id or None))
    if format:
        query = query.where(
            ResourceVersion.file_key.is_not(None)
            if format == "pdf"
            else ResourceVersion.file_key.is_(None)
        )
    q = " ".join(q.split())
    if q:
        from_matches = select(Passage.version_id).where(text_match(q))
        query = query.where(
            or_(
                Course.title.icontains(q, autoescape=True),
                Course.code.icontains(q, autoescape=True),
                ResourceVersion.title.icontains(q, autoescape=True),
                ResourceVersion.id.in_(from_matches),
            )
        )
    size = 20
    rows = db.execute(
        query.order_by(Course.title, ResourceVersion.title, ResourceVersion.id)
        .offset(offset)
        .limit(size + 1)
    ).all()
    results = []
    for version, course, institution in rows[:size]:
        matches = (
            db.scalars(
                select(Passage)
                .where(Passage.version_id == version.id, text_match(q))
                .order_by(Passage.ordinal)
                .limit(5)
            )
            if q and version.file_key
            else ()
        )
        locations = []
        for passage in matches:
            text = " ".join(passage.body.split())
            found = text.lower().find(q.lower())
            start = max(0, found - 50)
            end = start + max(160, len(q) + 60)
            excerpt = ("…" if start else "") + text[start:end] + ("…" if end < len(text) else "")
            locations.append({**passage_view(passage, version), "excerpt": excerpt})
        results.append({**version_view(version, course, institution), "matches": locations})
    return {"items": results, "next_offset": offset + size if len(rows) > size else None}


@router.get("/resources/{resource_id}/versions/{version}/pages/{page}")
def open_page(db: Db, user: Student, resource_id: Ref, version: Ref, page: Ref):
    record, course, institution = available_row(db, resource_id, version)
    require_page(record, page)
    passages = db.scalars(
        select(Passage).where(Passage.version_id == record.id).order_by(Passage.ordinal)
    ).all()
    passage = next((row for row in passages if row.page == page), None)
    if passage is None:
        raise HTTPException(404, "source_unavailable")
    bookmark = db.get(LibraryBookmark, (user.id, record.id, page))
    body = lesson_text(passages).get(page)
    return {
        **version_view(record, course, institution),
        "highlights": highlight_regions(record.file_key, page, body)
        if record.file_key and body
        else [],
        "page": page,
        "passage": {**passage_view(passage, record), "text": passage.body},
        "outline": [passage_view(row, record) for row in passages],
        "bookmarked": bool(bookmark),
    }


@router.get("/resources/{resource_id}/versions/{version}/pages/{page}/image")
def open_image(db: Db, user: Student, resource_id: Ref, version: Ref, page: Ref):
    record, _, _ = available_row(db, resource_id, version)
    return render_page(record, page)


@router.get("/resources/{resource_id}/versions/{version}/download")
def download(db: Db, user: Student, resource_id: Ref, version: Ref):
    record, _, _ = available_row(db, resource_id, version)
    if not record.allow_download or record.file_key is None:
        raise HTTPException(403, "download_unavailable")
    path = academic_file(record.file_key)
    if not path.is_file():
        raise HTTPException(404, "source_unavailable")
    return FileResponse(
        path,
        media_type="application/pdf",
        headers=FILE_HEADERS,
        filename=f"unihub-{resource_id}-v{version}.pdf",
    )


@router.get("/me/library/bookmarks")
def bookmarks(db: Db, user: Student):
    query = (
        resource_rows.add_columns(LibraryBookmark.page)
        .join(LibraryBookmark, LibraryBookmark.version_id == ResourceVersion.id)
        .where(LibraryBookmark.student_id == user.id)
        .order_by(ResourceVersion.title, ResourceVersion.id, LibraryBookmark.page)
    )
    result = []
    for record, course, institution, page in db.execute(query):
        if record.status in AVAILABLE:
            item = version_view(record, course, institution)
        else:
            # Keep the owner's anchor removable without returning revoked source content.
            item = {"id": record.resource_id, "version": record.version, "status": record.status}
        result.append({**item, "page": page})
    return result


bookmark_path = "/me/library/bookmarks/{resource_id}/versions/{version}/pages/{page}"


@router.put(bookmark_path, status_code=204)
def add_bookmark(db: Db, user: Student, resource_id: Ref, version: Ref, page: PageRef):
    record, _, _ = available_row(db, resource_id, version)
    require_page(record, page, bookmark=True)
    db.execute(
        insert(LibraryBookmark)
        .values(student_id=user.id, version_id=record.id, page=page)
        .on_conflict_do_nothing()
    )
    db.commit()


@router.delete(bookmark_path, status_code=204)
def remove_bookmark(db: Db, user: Student, resource_id: Ref, version: Ref, page: PageRef):
    version_id = select(ResourceVersion.id).where(*version_ref(resource_id, version))
    db.execute(
        delete(LibraryBookmark).where(
            LibraryBookmark.version_id.in_(version_id),
            LibraryBookmark.page == page,
            LibraryBookmark.student_id == user.id,
        )
    )
    db.commit()
