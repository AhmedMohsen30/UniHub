"""Private reader conversation shared by the panel and expanded view."""

from tempfile import TemporaryFile
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query
from sqlalchemy import func, select, tuple_
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from api import generation
from api.academics import Student
from api.auth import Db
from api.db import Conversation, Exchange, ProcessingJob, ResourceVersion
from api.evidence import Question, retrieve, scope_for
from api.library import AVAILABLE, Ref
from api.library_processing import academic_file

router = APIRouter()


@router.get("/health/assistant")
def health(db: Db):
    try:
        root = academic_file("probe").parent
        root.mkdir(parents=True, exist_ok=True)
        with TemporaryFile(dir=root) as probe:
            probe.write(b"ok")
            probe.flush()
        storage = "ready"
    except OSError:
        storage = "unavailable"
    jobs = db.execute(select(ProcessingJob.status, func.count()).group_by(ProcessingJob.status))
    return {
        "storage": storage,
        "extraction": {status: count for status, count in jobs},
        "generation": generation.readiness(),
    }


@router.post("/conversations", status_code=201)
def resume(db: Db, user: Student):
    # P04 has a single thread per student, including simultaneous panel opens.
    db.execute(insert(Conversation).values(student_id=user.id).on_conflict_do_nothing())
    thread = db.scalar(select(Conversation.id).where(Conversation.student_id == user.id))
    db.commit()
    return {"id": thread}


def require_owner(db: Session, student: int, conversation: int):
    if not db.scalar(
        select(Conversation.id).where(
            Conversation.id == conversation, Conversation.student_id == student
        )
    ):
        raise HTTPException(404, "conversation_unavailable")


def references(reply: dict):
    return [*reply["citations"], *(row["source"] for row in reply["excerpts"])]


def available(db: Session, refs: list[dict]) -> set[tuple[int, int]]:
    keys = {(ref["resourceId"], ref["version"]) for ref in refs}
    if not keys:
        return set()
    return {
        (row.resource_id, row.version)
        for row in db.scalars(
            select(ResourceVersion)
            .where(
                tuple_(ResourceVersion.resource_id, ResourceVersion.version).in_(keys),
                ResourceVersion.status.in_(AVAILABLE),
                ResourceVersion.approved_at.is_not(None),
                ResourceVersion.published_at.is_not(None),
            )
            .with_for_update(read=True)
        )
        if row.file_key and academic_file(row.file_key).is_file()
    }


def view(row: Exchange, active: set[tuple[int, int]]) -> dict:
    reply = row.reply
    question = row.question
    context = question["context"]
    if context["resourceId"] and (context["resourceId"], context["version"]) not in active:
        question = {**question, "context": {**context, "selection": None}}
    if any((r["resourceId"], r["version"]) not in active for r in references(reply)):
        # Preserve historical links without exposing the withdrawn text or excerpts.
        reply = {
            "state": "source_unavailable",
            "text": "",
            "excerpts": [],
            "citations": [
                {k: r[k] for k in ("resourceId", "version", "page", "passageId")}
                for r in references(reply)
            ],
        }
    return {"messageId": row.id, "question": question, **reply}


path = "/conversations/{conversation}/messages"


@router.get(path)
def messages(
    db: Db,
    user: Student,
    conversation: Ref,
    before: Annotated[int | None, Query(gt=0, le=2147483647)] = None,
):
    require_owner(db, user.id, conversation)
    query = select(Exchange).where(Exchange.conversation_id == conversation)
    if before:
        query = query.where(Exchange.id < before)
    rows = db.scalars(query.order_by(Exchange.id.desc()).limit(31)).all()
    batch = rows[:30][::-1]
    refs = [ref for row in batch for ref in references(row.reply)]
    refs.extend(row.question["context"] for row in batch if row.question["context"]["resourceId"])
    active = available(db, refs)
    return {
        "items": [view(row, active) for row in batch],
        "before": batch[0].id if len(rows) > 30 else None,
    }


@router.post(path, status_code=201)
def ask(db: Db, user: Student, conversation: Ref, body: Question):
    student = user.id
    require_owner(db, student, conversation)
    hits = retrieve(db, body)
    mode = generation.provider()
    db.commit()  # Release the connection while waiting for the model.
    reply = generation.respond(body, hits, mode)
    require_owner(db, student, conversation)
    refs = [hit.source.model_dump() for hit in hits]
    if body.context.resourceId:
        refs.append(body.context.model_dump())
    active = available(db, refs)
    if any((r["resourceId"], r["version"]) not in active for r in refs):
        raise HTTPException(404, "source_unavailable")
    row = Exchange(
        conversation_id=conversation,
        question=body.model_dump(),
        reply=reply,
        retrieval={
            "scope": scope_for(body),
            "mode": mode,
            "ranker": "lexical-v1",
            "hits": [{**h.source.model_dump(), "score": h.score} for h in hits],
        },
    )
    db.add(row)
    db.flush()
    result = view(row, active)
    db.commit()
    return result
