from datetime import UTC, datetime
from typing import Annotated, Literal

from fastapi import APIRouter, BackgroundTasks, File, Form, HTTPException, UploadFile
from pydantic import Field, HttpUrl, ValidationError, field_validator
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from api.academic_inputs import Id, Input, Revision
from api.auth import Db
from api.catalog import Admin, units
from api.db import Course, Department, Passage, ProcessingJob, Resource, ResourceVersion, University
from api.library import (
    AVAILABLE,
    Kind,
    Language,
    Level,
    Ref,
    passage_view,
    render_page,
    resource_rows,
    version_ref,
    version_view,
)
from api.library_processing import (
    PROCESSOR,
    PdfProblem,
    academic_file,
    page_warnings,
    retryable,
    run_job,
    store_pdf,
    version_job,
)

router = APIRouter(prefix="/admin/resources")
version_path = "/{resource_id}/versions/{version}"


class Metadata(Input):
    title: str = Field(min_length=1, max_length=180)
    attribution: str = Field(min_length=1, max_length=500)
    course_id: Id
    institution_id: Id | None = None
    language: Language
    level: Level
    kind: Kind
    external_url: HttpUrl | None = None
    allow_download: bool = False

    @field_validator("title", "attribution")
    @classmethod
    def text_only(cls, value: str) -> str:
        if "\x00" in value:
            raise ValueError("Invalid text")
        return value

    @field_validator("external_url")
    @classmethod
    def public_link(cls, url: HttpUrl | None) -> HttpUrl | None:
        if url and (url.username is not None or url.password is not None):
            raise ValueError("Credentials in URL")
        return url


class OutlineEdit(Revision):
    chapter: str = Field(min_length=1, max_length=180)
    topic: str = Field(min_length=1, max_length=180)
    lesson: str = Field(min_length=1, max_length=180)

    @field_validator("chapter", "topic", "lesson")
    @classmethod
    def text_only(cls, value: str) -> str:
        return Metadata.text_only(value)


def admin_row(db: Session, resource_id: int, version: int, *, lock: bool = False):
    query = resource_rows.where(*version_ref(resource_id, version))
    if lock:
        query = query.with_for_update(read=True, of=ResourceVersion)
    row = db.execute(query).one_or_none()
    if row is None:
        raise HTTPException(404, "source_unavailable")
    return row


def locked_version(db: Session, resource_id: int, number: int, revision: int) -> ResourceVersion:
    if not db.get(Resource, resource_id, with_for_update=True):
        raise HTTPException(404, "source_unavailable")
    version = db.scalar(
        select(ResourceVersion).where(*version_ref(resource_id, number)).with_for_update()
    )
    if version is None:
        raise HTTPException(404, "source_unavailable")
    if version.revision != revision:
        raise HTTPException(409, "stale")
    return version


def write_upload(file: UploadFile | None) -> str | None:
    if file is None:
        return None
    try:
        return store_pdf(file.file)
    except PdfProblem as exc:
        raise HTTPException(413 if str(exc) == "pdf_too_large" else 422, str(exc))
    except OSError:
        raise HTTPException(503, "file_storage_unavailable")


def create_version(
    db: Session, background: BackgroundTasks, record: ResourceVersion, new_key: str | None
):
    try:
        db.add(record)
        db.flush()
        db.add(
            ProcessingJob(
                version_id=record.id,
                processor=PROCESSOR,
                status="queued" if record.file_key else "ready",
            )
        )
        row_id, resource_id, number = record.id, record.resource_id, record.version
        queued = bool(record.file_key)
        db.flush()
    except Exception:
        db.rollback()
        if new_key:
            academic_file(new_key).unlink(missing_ok=True)
        raise
    db.commit()
    if queued:
        background.add_task(run_job, row_id)
    return {"id": resource_id, "version": number}


@router.get("")
def queue(db: Db, user: Admin):
    rows = db.execute(
        resource_rows.add_columns(ProcessingJob.status, ProcessingJob.error)
        .join(ProcessingJob, ProcessingJob.version_id == ResourceVersion.id)
        .where(ProcessingJob.processor == PROCESSOR)
        .order_by(ResourceVersion.id.desc())
    )
    return [
        {**version_view(version, course, institution), "job_status": status, "job_error": error}
        for version, course, institution, status, error in rows
    ]


@router.post("", status_code=201)
def draft(
    db: Db,
    user: Admin,
    background: BackgroundTasks,
    metadata: Annotated[str, Form(max_length=8000)],
    file: Annotated[UploadFile | None, File()] = None,
):
    try:
        data = Metadata.model_validate_json(metadata)
    except ValidationError:
        raise HTTPException(422, "invalid_metadata")
    active_departments = units.with_only_columns(Department.id, maintain_column_froms=True)
    course = db.scalar(
        select(Course).where(
            Course.id == data.course_id,
            ~Course.archived,
            Course.department_id.in_(active_departments),
        )
    )
    if not course:
        raise HTTPException(422, "invalid_course")
    if data.institution_id is not None and not db.scalar(
        select(University.id).where(
            University.id == data.institution_id,
            University.active,
        )
    ):
        raise HTTPException(422, "invalid_institution")
    if not file and (not data.external_url or data.allow_download):
        raise HTTPException(422, "pdf_or_link_required")
    resource = Resource(course_id=course.id)
    db.add(resource)
    db.flush()
    key = write_upload(file)
    fields = data.model_dump(mode="json", exclude={"course_id"})
    return create_version(
        db,
        background,
        ResourceVersion(resource_id=resource.id, version=1, file_key=key, **fields),
        key,
    )


@router.get(version_path)
def preview(db: Db, user: Admin, resource_id: Ref, version: Ref):
    record, course, institution = admin_row(db, resource_id, version, lock=True)
    job = version_job(db, record.id)
    passages = db.scalars(
        select(Passage).where(Passage.version_id == record.id).order_by(Passage.ordinal)
    ).all()
    latest = db.scalar(
        select(func.max(ResourceVersion.version)).where(ResourceVersion.resource_id == resource_id)
    )
    return {
        **version_view(record, course, institution),
        "revision": record.revision,
        "latest": latest == version,
        "job": {
            "status": job.status,
            "error": job.error,
            "attempts": job.attempts,
            "processor": job.processor,
            "retryable": retryable(job),
        },
        "pages": [{**passage_view(row, record), "text": row.body} for row in passages],
        "page_labels": record.page_labels,
        "warnings": page_warnings(record.page_labels, passages),
    }


@router.get(version_path + "/pages/{page}/image")
def preview_image(db: Db, user: Admin, resource_id: Ref, version: Ref, page: Ref):
    record, _, _ = admin_row(db, resource_id, version)
    return render_page(record, page)


@router.put(version_path + "/pages/{page}/outline", status_code=204)
def edit_outline(db: Db, user: Admin, resource_id: Ref, version: Ref, page: Ref, body: OutlineEdit):
    record = locked_version(db, resource_id, version, body.expected_revision)
    if record.status != "review":
        raise HTTPException(409, "invalid_transition")
    passage = db.get(Passage, (record.id, page))
    if not passage:
        raise HTTPException(404, "source_unavailable")
    passage.chapter, passage.topic, passage.lesson = body.chapter, body.topic, body.lesson
    record.revision += 1
    db.commit()


Transition = Literal["review", "return", "approve", "publish", "revoke", "retry"]


@router.post(version_path + "/actions/{action}", status_code=204)
def transition(
    db: Db,
    user: Admin,
    background: BackgroundTasks,
    resource_id: Ref,
    version: Ref,
    action: Transition,
    body: Revision,
):
    record = locked_version(db, resource_id, version, body.expected_revision)
    job = version_job(db, record.id)
    ready = job.status == "ready"
    if ready and record.file_key and action in {"review", "approve", "publish"}:
        pages = db.scalars(select(Passage).where(Passage.version_id == record.id)).all()
        ready = bool(record.page_labels) and not page_warnings(record.page_labels, pages)
    if action == "retry" and record.status == "draft" and record.file_key and retryable(job):
        job.status = "queued"
        job.error = None
        background.add_task(run_job, record.id)
    elif action == "review" and record.status == "draft" and ready:
        record.status = "review"
    elif action == "return" and record.status in {"review", "approved"}:
        record.status = "draft"
        record.approved_by = record.approved_at = None
    elif action == "approve" and record.status == "review" and ready:
        record.status = "approved"
        record.approved_by, record.approved_at = user.id, datetime.now(UTC)
    elif action == "publish" and record.status == "approved" and ready:
        past = db.scalar(
            select(ResourceVersion)
            .where(
                ResourceVersion.resource_id == resource_id,
                ResourceVersion.published_at.is_not(None),
            )
            .order_by(ResourceVersion.version.desc())
            .limit(1)
            .with_for_update()
        )
        if past and past.version > version:
            raise HTTPException(409, "newer_version_published")
        if past and past.status == "published":
            past.status = "superseded"
            past.revision += 1
            db.flush()  # Remove the earlier row from the unique index before publishing.
        record.status, record.published_at = "published", datetime.now(UTC)
    elif action == "revoke" and record.status in AVAILABLE:
        record.status = "revoked"
    else:
        raise HTTPException(409, "invalid_transition")
    record.revision += 1
    db.commit()


@router.post(version_path + "/reprocess", status_code=201)
def reprocess(
    db: Db,
    user: Admin,
    background: BackgroundTasks,
    resource_id: Ref,
    version: Ref,
    expected_revision: Annotated[int, Form(ge=1, le=2147483647)],
    file: Annotated[UploadFile | None, File()] = None,
    allow_download: Annotated[bool, Form()] = False,
):
    source = locked_version(db, resource_id, version, expected_revision)
    latest = db.scalar(
        select(func.max(ResourceVersion.version)).where(ResourceVersion.resource_id == resource_id)
    )
    if latest != version or (not source.file_key and not file):
        raise HTTPException(409, "invalid_transition")
    key = write_upload(file)
    return create_version(
        db,
        background,
        ResourceVersion(
            resource_id=resource_id,
            version=version + 1,
            title=source.title,
            attribution=source.attribution,
            institution_id=source.institution_id,
            level=source.level,
            language=source.language,
            kind=source.kind,
            external_url=source.external_url,
            file_key=key or source.file_key,
            allow_download=allow_download if key else source.allow_download,
        ),
        key,
    )
