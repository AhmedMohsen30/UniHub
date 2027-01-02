from decimal import Decimal

from fastapi import APIRouter, HTTPException
from pydantic import TypeAdapter
from sqlalchemy import delete, select

from api.academic_inputs import Revision
from api.academics import EnrollmentView, Student, term_for
from api.auth import Db
from api.db import AcademicRevision, Enrollment, MarkComponent
from api.final_score import Distribution, GradeBand, SavedComponent, Target, final_score, number

router = APIRouter(prefix="/me/enrollments/{enrollment_id}")
target_input: TypeAdapter[Target] = TypeAdapter(Target)


def attempt(
    db: Db, owner: int, enrollment_id: int, revision: int | None = None, *, write: bool = False
) -> Enrollment:
    # Readers hold a shared lock until all components of the same revision are read.
    row = db.scalar(
        select(Enrollment)
        .filter_by(student_id=owner, id=enrollment_id)
        .with_for_update(read=not write)
    )
    if not row:
        raise HTTPException(404, "unknown_enrollment")
    if row.kind != "official":
        raise HTTPException(422, "official_only")
    if revision is not None and revision != row.revision:
        raise HTTPException(409, "stale")
    return row


def components_for(db: Db, row: Enrollment) -> list[SavedComponent]:
    rows = db.scalars(
        select(MarkComponent).filter_by(enrollment_id=row.id).order_by(MarkComponent.id)
    )
    return [SavedComponent.model_validate(c, from_attributes=True) for c in rows]


def snapshot(db: Db, row: Enrollment) -> dict:
    return {
        "updated_at": row.updated_at.isoformat(),
        "policy_id": row.policy_id,
        "policy": row.policy_snapshot,
        "status": row.official_status,
        "grade": row.official_grade,
        "components": [c.model_dump(mode="json") for c in components_for(db, row)],
    }


def archive(db: Db, row: Enrollment, change: str) -> None:
    db.add(
        AcademicRevision(
            enrollment_id=row.id,
            student_id=row.student_id,
            revision=row.revision,
            change=change,
            previous=snapshot(db, row),
        )
    )


@router.get("/revisions")
def revisions(db: Db, user: Student, enrollment_id: int):
    row = attempt(db, user.id, enrollment_id)
    history = db.scalars(
        select(AcademicRevision)
        .filter_by(student_id=user.id, enrollment_id=row.id)
        .order_by(AcademicRevision.revision.desc())
    )
    return {
        "legacy_unavailable": row.legacy_history,
        "current": snapshot(db, row),
        "revision": row.revision,
        "history": [
            {
                "revision": r.revision,
                "replaced_at": r.replaced_at,
                "change": r.change,
                "previous": r.previous,
            }
            for r in history
        ],
    }


def saved_target(row: Enrollment, components: list[SavedComponent]) -> dict | None:
    if row.course_target is None:
        return None
    target = target_input.validate_python({**row.course_target, "revision": row.revision})
    return {
        "choice": row.course_target,
        "result": final_score(components, row.policy_snapshot, target),
    }


def sheet(db: Db, row: Enrollment) -> dict:
    components = components_for(db, row)
    return {
        "enrollment": EnrollmentView.model_validate(row),
        "season": term_for(db, row.student_id, row.term_id).season,
        "revision": row.revision,
        "total": number(sum((c.maximum for c in components), start=Decimal(0)))
        if components
        else None,
        "components": [c.model_dump(mode="json") for c in components],
        "summary": final_score(components, row.policy_snapshot),
        "saved_target": saved_target(row, components),
    }


@router.get("/marks")
def read_marks(db: Db, user: Student, enrollment_id: int):
    return sheet(db, attempt(db, user.id, enrollment_id))


@router.put("/marks")
def save_marks(db: Db, user: Student, enrollment_id: int, body: Distribution):
    row = attempt(db, user.id, enrollment_id, body.expected_revision, write=True)
    archive(db, row, "marks")
    db.execute(delete(MarkComponent).where(MarkComponent.enrollment_id == row.id))
    db.add_all(MarkComponent(enrollment_id=row.id, **c.model_dump()) for c in body.components)
    row.revision += 1
    db.flush()
    result = sheet(db, row)
    db.commit()
    return result


@router.post("/target")
def preview(db: Db, user: Student, enrollment_id: int, body: Target):
    row = attempt(db, user.id, enrollment_id, body.revision)
    try:
        result = final_score(components_for(db, row), row.policy_snapshot, body)
    except ValueError as exc:
        raise HTTPException(422, "unknown_band") from exc
    return {**result, "revision": row.revision}


@router.put("/target")
def save_target(db: Db, user: Student, enrollment_id: int, body: Target):
    row = attempt(db, user.id, enrollment_id, body.revision, write=True)
    if isinstance(body, GradeBand):
        try:
            validation = final_score([], row.policy_snapshot, body)
        except ValueError as exc:
            raise HTTPException(422, "unknown_band") from exc
        if validation["status"] == "unsupported":
            raise HTTPException(422, "unknown_band")
    row.course_target = body.model_dump(mode="json", exclude={"revision"})
    row.revision += 1
    result = sheet(db, row)
    db.commit()
    return result


@router.delete("/target")
def clear_target(db: Db, user: Student, enrollment_id: int, body: Revision):
    row = attempt(db, user.id, enrollment_id, body.expected_revision, write=True)
    if row.course_target is not None:
        row.course_target = None
        row.revision += 1
    result = sheet(db, row)
    db.commit()
    return result
