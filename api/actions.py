"""Preview and confirm private writes against an owned, versioned answer."""

from datetime import UTC, datetime, timedelta
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query
from pydantic import ConfigDict, Field, ValidationError
from sqlalchemy import select, tuple_
from sqlalchemy.orm import Session

from api.academic_inputs import Id, Input, Revision
from api.academics import Student
from api.auth import Db
from api.db import (
    ActionProposal,
    Conversation,
    Course,
    Exchange,
    Note,
    Passage,
    ProcessingJob,
    Resource,
    ResourceVersion,
)
from api.evidence import Locator
from api.library import AVAILABLE, Language, Ref
from api.library_processing import PROCESSOR, academic_file

router = APIRouter()
PREVIEW_TTL = timedelta(minutes=15)
Title = Annotated[str, Field(min_length=1, max_length=180, pattern=r"^[^\x00\r\n]+$")]


class CreateProposal(Input):
    kind: Literal["save_note"]
    conversation_id: Id
    message_id: Id


class EditProposal(Revision):
    title: Title


class Citation(Locator):
    title: str


class AnswerCitation(Citation):
    quote: str = Field(min_length=1, max_length=700)


class NotePayload(Input):
    model_config = ConfigDict(str_strip_whitespace=False)

    title: Title
    text: str
    language: Language
    citations: list[Citation] = Field(min_length=1, max_length=4)


def owned_exchange(db: Session, student: int, conversation: int, message: int) -> Exchange:
    row = db.scalar(
        select(Exchange)
        .join(Conversation, Conversation.id == Exchange.conversation_id)
        .where(
            Exchange.id == message,
            Conversation.id == conversation,
            Conversation.student_id == student,
        )
        .with_for_update(read=True, of=(Conversation, Exchange))
    )
    if row is None:
        raise HTTPException(404, "answer_unavailable")
    return row


def cited_versions(
    db: Session,
    citations: list[Citation],
    *,
    lock: bool = False,
) -> dict[tuple[int, int], ResourceVersion]:
    keys = {(source.resourceId, source.version) for source in citations}
    query = (
        select(ResourceVersion)
        .where(
            tuple_(ResourceVersion.resource_id, ResourceVersion.version).in_(keys),
            ResourceVersion.status.in_(AVAILABLE),
            ResourceVersion.approved_at.is_not(None),
            ResourceVersion.published_at.is_not(None),
        )
        .order_by(ResourceVersion.id)
    )
    if lock:
        # Admin transitions take an exclusive row lock on this same version.
        query = (
            query.join(Resource, Resource.id == ResourceVersion.resource_id)
            .join(Course, Course.id == Resource.course_id)
            .join(ProcessingJob, ProcessingJob.version_id == ResourceVersion.id)
            .where(
                ~Course.archived,
                ProcessingJob.processor == PROCESSOR,
                ProcessingJob.status == "ready",
            )
            .with_for_update(read=True, of=ResourceVersion)
        )
    return {
        (row.resource_id, row.version): row
        for row in db.scalars(query)
        if row.file_key and academic_file(row.file_key).is_file()
    }


def cited_passage(db: Session, versions: dict[tuple[int, int], ResourceVersion], source: Citation):
    version = versions.get((source.resourceId, source.version))
    if version and source.page <= len(version.page_labels):
        passage = db.get(Passage, (version.id, source.passageId))
        if passage and passage.page == source.page:
            return version, passage
    return None


def note_preview(db: Session, exchange: Exchange, title: str | None = None):
    reply = exchange.reply
    if reply["state"] != "grounded" or not reply["text"].strip() or not reply["citations"]:
        raise HTTPException(409, "answer_unsupported")
    try:
        citations = [AnswerCitation.model_validate(item) for item in reply["citations"]]
        sources = [
            Citation.model_validate(item.model_dump(exclude={"quote"})) for item in citations
        ]
        payload = NotePayload(
            title=title or " ".join(exchange.question["text"].split())[:180].rstrip(),
            text=reply["text"],
            language=exchange.question["language"],
            citations=sources,
        )
    except ValidationError as exc:
        raise HTTPException(409, "answer_unsupported") from exc
    versions = cited_versions(db, sources, lock=True)
    revisions: dict[str, int] = {}
    for source in citations:
        match = cited_passage(db, versions, source)
        if not match or source.quote not in " ".join(match[1].body.split()):
            raise HTTPException(409, "source_unavailable")
        version, _ = match
        revisions[str(version.id)] = version.revision
    return payload.model_dump(), revisions


def locked_proposal(db: Session, student: int, proposal: int, revision: int) -> ActionProposal:
    row = db.scalar(
        select(ActionProposal)
        .where(ActionProposal.id == proposal, ActionProposal.student_id == student)
        .with_for_update()
    )
    if row is None:
        raise HTTPException(404, "proposal_unavailable")
    if row.revision != revision:
        raise HTTPException(409, "stale_preview")
    return row


def require_pending(row: ActionProposal):
    if row.state != "pending":
        raise HTTPException(409, "preview_closed")
    if row.expires_at <= datetime.now(UTC):
        raise HTTPException(409, "preview_expired")


def preview_view(row: ActionProposal):
    return {
        "id": row.id,
        "kind": row.kind,
        "revision": row.revision,
        "state": row.state,
        "conversation_id": row.conversation_id,
        "message_id": row.message_id,
        "payload": row.payload,
        "expires_at": row.expires_at,
    }


@router.post("/actions", status_code=201)
def create(db: Db, user: Student, body: CreateProposal):
    message = owned_exchange(db, user.id, body.conversation_id, body.message_id)
    payload, revisions = note_preview(db, message)
    row = ActionProposal(
        student_id=user.id,
        conversation_id=message.conversation_id,
        message_id=message.id,
        message_revision=message.revision,
        kind=body.kind,
        payload=payload,
        source_revisions=revisions,
        expires_at=datetime.now(UTC) + PREVIEW_TTL,
    )
    db.add(row)
    db.flush()
    result = preview_view(row)
    db.commit()
    return result


@router.patch("/actions/{proposal}")
def edit(db: Db, user: Student, proposal: Ref, body: EditProposal):
    row = locked_proposal(db, user.id, proposal, body.expected_revision)
    require_pending(row)
    message = owned_exchange(db, user.id, row.conversation_id, row.message_id)
    if row.message_revision != message.revision:
        raise HTTPException(409, "stale_preview")
    row.payload, row.source_revisions = note_preview(db, message, body.title)
    require_pending(row)
    row.revision += 1
    row.expires_at = datetime.now(UTC) + PREVIEW_TTL
    result = preview_view(row)
    db.commit()
    return result


@router.post("/actions/{proposal}/cancel", status_code=204)
def cancel(db: Db, user: Student, proposal: Ref, body: Revision):
    row = locked_proposal(db, user.id, proposal, body.expected_revision)
    if row.state == "confirmed":
        raise HTTPException(409, "preview_closed")
    row.state = "cancelled"
    db.commit()


@router.post("/actions/{proposal}/confirm")
def confirm(db: Db, user: Student, proposal: Ref, body: Revision):
    row = locked_proposal(db, user.id, proposal, body.expected_revision)
    message = owned_exchange(db, user.id, row.conversation_id, row.message_id)
    if row.state == "confirmed":
        note_id = db.execute(select(Note.id).where(Note.proposal_id == row.id)).scalar_one()
    else:
        require_pending(row)
        if row.message_revision != message.revision:
            raise HTTPException(409, "stale_preview")
        payload, revisions = note_preview(db, message, row.payload["title"])
        if payload != row.payload or revisions != row.source_revisions:
            raise HTTPException(409, "stale_preview")
        require_pending(row)
        note = Note(proposal_id=row.id)
        db.add(note)
        row.state = "confirmed"
        db.flush()
        note_id = note.id
    db.commit()
    return {"note_id": note_id}


def owned_notes(student: int):
    return (
        select(Note, ActionProposal)
        .join(ActionProposal, ActionProposal.id == Note.proposal_id)
        .where(ActionProposal.student_id == student, ActionProposal.state == "confirmed")
    )


@router.get("/me/notes")
def notes(db: Db, user: Student, before: Annotated[int | None, Query(gt=0, le=2147483647)] = None):
    query = owned_notes(user.id)
    if before is not None:
        query = query.where(Note.id < before)
    rows = db.execute(query.order_by(Note.id.desc()).limit(31)).all()
    return {
        "items": [{"id": note.id, "title": row.payload["title"]} for note, row in rows[:30]],
        "before": rows[29][0].id if len(rows) > 30 else None,
    }


@router.get("/me/notes/{note_id}")
def note_detail(db: Db, user: Student, note_id: Ref):
    result = db.execute(owned_notes(user.id).where(Note.id == note_id)).one_or_none()
    if result is None:
        raise HTTPException(404, "note_unavailable")
    note, row = result
    citations = [Citation.model_validate(item) for item in row.payload["citations"]]
    versions = cited_versions(db, citations)
    return {
        "id": note.id,
        **row.payload,
        "citations": [
            {**source.model_dump(), "available": cited_passage(db, versions, source) is not None}
            for source in citations
        ],
    }
