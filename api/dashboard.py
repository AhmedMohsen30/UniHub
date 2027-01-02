from collections.abc import Sequence
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query
from pydantic import Field, model_validator
from sqlalchemy import select

from api.academic_history import report
from api.academic_inputs import Input
from api.academics import EnrollmentView, Student, policy_for, profile_for, term_for, term_view
from api.actions import owned_notes
from api.auth import Db
from api.db import Enrollment, Note, Passage, Resource, ResourceVersion, StudentProfile
from api.library import available_row, published_resources, version_view
from api.marks import components_for, saved_target

router = APIRouter(prefix="/me/dashboard")
WIDGETS = ("current-term", "course-target", "latest-resource", "saved-notes", "gpa")
ContextId = Annotated[int, Query(gt=0, le=2147483647)]


class LayoutEdit(Input):
    expected_revision: int = Field(strict=True, ge=0, le=2147483647)
    order: list[str] = Field(max_length=len(WIDGETS))
    hidden: list[str] = Field(max_length=len(WIDGETS))

    @model_validator(mode="after")
    def validate_ids(self):
        for values in (self.order, self.hidden):
            if len(values) != len(set(values)) or set(values).difference(WIDGETS):
                raise ValueError("invalid_widgets")
        return self


def normalize(layout: dict | None) -> dict:
    saved = layout or {}
    order = dict.fromkeys(key for key in saved.get("order", []) if key in WIDGETS)
    hidden = set(saved.get("hidden", []))
    return {
        "revision": saved.get("revision", 0),
        "order": list(dict.fromkeys((*order, *WIDGETS))),
        "hidden": [key for key in WIDGETS if key in hidden],
        "defaults": list(WIDGETS),
    }


@router.put("")
def save_layout(db: Db, user: Student, body: LayoutEdit):
    profile = db.scalars(
        select(StudentProfile).filter_by(user_id=user.id).with_for_update()
    ).one()
    current = normalize(profile.dashboard_layout)
    if body.expected_revision != current["revision"]:
        raise HTTPException(409, "stale")
    layout = normalize({
        "revision": current["revision"] + 1, "order": body.order, "hidden": body.hidden,
    })
    profile.dashboard_layout = {k: v for k, v in layout.items() if k != "defaults"}
    db.commit()
    return layout


def resume_source(db: Db, resource_id: int, version: int, page: int):
    try:
        source, course, institution = available_row(db, resource_id, version)
    except HTTPException as exc:
        if exc.status_code == 404:
            return None
        raise
    locator = db.scalar(
        select(Passage.ordinal).where(Passage.version_id == source.id, Passage.page == page)
    )
    if locator is not None and 1 <= page <= len(source.page_labels):
        return {**version_view(source, course, institution), "page": page}
    return None


@router.get("")
def dashboard(
    db: Db, user: Student, resource_id: ContextId | None = None,
    version: ContextId | None = None, page: ContextId | None = None,
):
    profile = profile_for(db, user.id)
    term = None
    enrollments: Sequence[Enrollment] = []
    targets = []
    latest = None
    if profile and profile.current_term_id is not None:
        term = term_for(db, user.id, profile.current_term_id)
        enrollments = db.scalars(
            select(Enrollment)
            .filter_by(student_id=user.id, term_id=term.id)
            .order_by(Enrollment.code, Enrollment.id)
            .with_for_update(read=True)
        ).all()
        for row in enrollments:
            if row.kind == "official" and row.course_target is not None:
                components = components_for(db, row)
                target = saved_target(row, components)
                assert target is not None
                blockers = {
                    *target["result"].get("missing", []),
                    *target["result"].get("exempt", []),
                    *(hurdle["id"] for hurdle in target["result"].get("hurdles", [])),
                }
                targets.append({
                    "enrollment_id": row.id,
                    **target,
                    "blocked_components": [part.name for part in components if part.id in blockers],
                })
        if enrollments:
            publication = db.execute(
                published_resources()
                .where(Resource.course_id.in_([row.course_id for row in enrollments]))
                .order_by(ResourceVersion.published_at.desc(), ResourceVersion.id.desc())
                .limit(1)
            ).one_or_none()
            if publication is not None:
                latest = version_view(*publication)
    notes = db.execute(owned_notes(user.id).order_by(Note.id.desc()).limit(3)).all()
    assert user.profile is not None
    return {
        **report(db, user.id, widget=True),
        "layout": normalize(user.profile.dashboard_layout),
        "term": term_view(term, policy_for(db, term)) if term else None,
        "enrollments": [EnrollmentView.model_validate(row) for row in enrollments],
        "targets": targets,
        "resource": latest,
        "resume": resume_source(db, resource_id, version, page) if resource_id and version and page
        else None,
        "notes": [{"id": note.id, "title": proposal.payload["title"]} for note, proposal in notes],
    }
