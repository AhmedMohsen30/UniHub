from datetime import date
from decimal import Decimal
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict
from sqlalchemy import func, select

from api.academic_inputs import EnrollmentInput, ProfileInput, Rules, TermInput
from api.auth import Db, Owner
from api.catalog import router as catalog
from api.catalog import units
from api.db import (
    AcademicProfile,
    Course,
    Department,
    Enrollment,
    PolicyVersion,
    StudentProfile,
    Term,
    University,
    User,
)

router = APIRouter()
router.include_router(catalog)


def student(user: Owner) -> User:
    if user.role != "student":
        raise HTTPException(403, "wrong_role")
    return user


Student = Annotated[User, Depends(student)]


def lock_student(db: Db, student_id: int) -> None:
    # Serialize term creation, personal policy numbering and attempt allocation per owner.
    db.execute(
        select(StudentProfile.user_id).where(StudentProfile.user_id == student_id).with_for_update()
    ).one()


def profile_for(db: Db, student_id: int):
    return db.scalar(select(AcademicProfile).filter_by(student_id=student_id))


def term_for(db: Db, student_id: int, term_id: int) -> Term:
    term = db.scalar(select(Term).filter_by(student_id=student_id, id=term_id))
    if not term:
        raise HTTPException(404, "unknown_term")
    return term


def policy_for(db: Db, term: Term) -> PolicyVersion:
    return db.scalars(select(PolicyVersion).filter_by(id=term.policy_id)).one()


def term_view(term: Term, policy: PolicyVersion):
    return {
        "id": term.id,
        "revision": term.revision,
        "academic_year": term.academic_year,
        "season": term.season,
        "starts_on": term.starts_on,
        "ends_on": term.ends_on,
        "university_id": term.university_id,
        "policy_id": policy.id,
        "version": policy.version,
        "rules": policy.rules,
    }


@router.get("/me/terms")
def terms(db: Db, user: Student):
    rows = db.execute(
        select(Term, PolicyVersion)
        .join(PolicyVersion)
        .where(Term.student_id == user.id)
        .order_by(Term.id.desc())
    )
    return [term_view(t, p) for t, p in rows]


def period(term: Term | TermInput):
    return term.academic_year, ("fall", "spring", "summer").index(term.season)


def resolve_term(
    db: Db,
    student_id: int,
    body: TermInput,
    profile: AcademicProfile | None,
    *,
    allow_existing: bool,
) -> Term:
    if (
        profile
        and profile.opening_credits
        and period(body) < period(term_for(db, student_id, profile.opening_term_id))
    ):
        raise HTTPException(409, "opening_overlap")
    existing = db.scalar(
        select(Term).filter_by(
            student_id=student_id, academic_year=body.academic_year, season=body.season
        )
    )
    if existing:
        if not allow_existing:
            raise HTTPException(409, "duplicate_term")
        if existing.university_id != body.university_id or (
            body.personal_rules
            and body.personal_rules != Rules.model_validate(policy_for(db, existing).rules)
        ):
            raise HTTPException(409, "locked_term")
        if body.starts_on and (existing.starts_on, existing.ends_on) != (
            body.starts_on,
            body.ends_on,
        ):
            raise HTTPException(409, "locked_term")
        return existing

    if (
        profile
        and profile.opening_cutoff
        and (not body.starts_on or body.starts_on <= profile.opening_cutoff)
    ):
        raise HTTPException(409, "opening_overlap")
    if body.starts_on and body.ends_on:
        for other in db.scalars(select(Term).filter_by(student_id=student_id)):
            if not other.starts_on or not other.ends_on:
                continue
            if (period(body) < period(other) and body.ends_on >= other.starts_on) or (
                period(body) > period(other) and body.starts_on <= other.ends_on
            ):
                raise HTTPException(409, "term_overlap")

    policy: PolicyVersion | None
    if body.personal_rules:
        policy = db.scalar(
            select(PolicyVersion)
            .filter_by(owner_id=student_id)
            .order_by(PolicyVersion.version.desc())
            .limit(1)
        )
        if not policy or Rules.model_validate(policy.rules) != body.personal_rules:
            policy = PolicyVersion(
                owner_id=student_id,
                version=policy.version + 1 if policy else 1,
                rules=body.personal_rules.model_dump(mode="json", exclude_none=True),
            )
            db.add(policy)
            db.flush()
    else:
        policy = db.scalar(
            select(PolicyVersion)
            .join(University)
            .where(University.id == body.university_id, University.active)
            .order_by(PolicyVersion.version.desc())
            .limit(1)
        )
        if not policy:
            raise HTTPException(422, "policy_unavailable")
    term = Term(
        student_id=student_id,
        academic_year=body.academic_year,
        season=body.season,
        starts_on=body.starts_on,
        ends_on=body.ends_on,
        university_id=body.university_id,
        policy_id=policy.id,
    )
    db.add(term)
    db.flush()
    return term


@router.post("/me/terms", status_code=201)
def create_term(db: Db, user: Student, body: TermInput):
    lock_student(db, user.id)
    term = resolve_term(db, user.id, body, profile_for(db, user.id), allow_existing=False)
    result = term_view(term, policy_for(db, term))
    db.commit()
    return result


class StudentRecord(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    revision: int
    student_id: int


class ProfileView(StudentRecord):
    current_term_id: int
    opening_term_id: int
    department_id: int | None
    other_department: str | None
    year: int
    target_gpa: Decimal | None
    opening_cutoff: date | None
    opening_credits: Decimal
    opening_gpa: Decimal | None
    opening_points: Decimal | None


class EnrollmentView(StudentRecord):
    term_id: int
    course_id: int
    course_revision: int
    code: str
    title: str
    kind: str
    requirement: str
    attempt: int
    credits: Decimal
    policy_id: int
    policy_snapshot: dict
    official_grade: str | None
    official_status: str | None


@router.get("/me/academics")
def academics(db: Db, user: Student) -> ProfileView | None:
    profile = profile_for(db, user.id)
    return ProfileView.model_validate(profile) if profile else None


@router.patch("/me")
def onboard(db: Db, user: Student, body: ProfileInput) -> ProfileView:
    with db.begin_nested():
        profile = save_profile(db, user, body)
    db.commit()
    return ProfileView.model_validate(profile)


def save_profile(db: Db, user: Student, body: ProfileInput) -> AcademicProfile:
    lock_student(db, user.id)
    profile = profile_for(db, user.id)
    if body.expected_revision != (profile.revision if profile else 0):
        raise HTTPException(409, "stale")
    if body.university_id is None:
        if body.department_id or not body.other_department:
            raise HTTPException(422, "invalid_department")
    elif body.other_department or not db.scalar(
        units.where(Department.id == body.department_id, University.id == body.university_id)
    ):
        raise HTTPException(422, "invalid_department")

    term = resolve_term(db, user.id, body, profile, allow_existing=True)
    scale = Decimal(policy_for(db, term).rules["scale"])
    if body.target_gpa is not None and body.target_gpa > scale:
        raise HTTPException(422, "invalid_goal")
    if not profile:
        if (
            body.opening_gpa is not None and (not body.opening_credits or body.opening_gpa > scale)
        ) or (
            body.opening_points is not None
            and (not body.opening_credits or body.opening_points > scale * body.opening_credits)
        ):
            raise HTTPException(422, "invalid_opening")
        if body.opening_cutoff and (
            not body.opening_credits
            or not term.starts_on
            or body.opening_cutoff >= term.starts_on
            or any(
                not t.starts_on or t.starts_on <= body.opening_cutoff
                for t in db.scalars(select(Term).filter_by(student_id=user.id))
            )
        ):
            raise HTTPException(409, "opening_overlap")
        if body.opening_credits and any(
            period(t) < period(term) for t in db.scalars(select(Term).filter_by(student_id=user.id))
        ):
            raise HTTPException(409, "opening_overlap")
        profile = AcademicProfile(
            student_id=user.id,
            opening_term_id=term.id,
            opening_cutoff=body.opening_cutoff,
            opening_gpa=body.opening_gpa,
            opening_points=body.opening_points,
            opening_credits=body.opening_credits,
        )
        db.add(profile)
    else:
        for key in {
            "opening_cutoff",
            "opening_credits",
            "opening_points",
            "opening_gpa",
        } & body.model_fields_set:
            if getattr(profile, key) != getattr(body, key):
                raise HTTPException(409, "opening_locked")
        profile.revision += 1
    profile.current_term_id = term.id
    profile.year = body.year
    profile.department_id = body.department_id
    profile.other_department = body.other_department
    profile.target_gpa = body.target_gpa
    return profile


@router.get("/me/enrollments")
def enrollments(db: Db, user: Student) -> list[EnrollmentView]:
    return [
        EnrollmentView.model_validate(e)
        for e in db.scalars(
            select(Enrollment).filter_by(student_id=user.id).order_by(Enrollment.id.desc())
        )
    ]


@router.get("/me/enrollments/{enrollment_id}")
def enrollment(db: Db, user: Student, enrollment_id: int) -> EnrollmentView:
    row = db.scalar(select(Enrollment).filter_by(id=enrollment_id, student_id=user.id))
    if not row:
        raise HTTPException(404, "unknown_enrollment")
    return EnrollmentView.model_validate(row)


@router.post("/me/enrollments", status_code=201)
def enroll(db: Db, user: Student, body: EnrollmentInput) -> EnrollmentView:
    lock_student(db, user.id)
    term = term_for(db, user.id, body.term_id)
    course = db.get(Course, body.course_id, with_for_update=True)
    if (
        not course
        or course.archived
        or not db.scalar(units.where(Department.id == course.department_id))
    ):
        raise HTTPException(404, "unknown_course")
    if course.revision != body.course_revision:
        raise HTTPException(409, "stale")
    credits = course.credits if body.kind == "official" else Decimal(0)
    if body.credits != credits:
        raise HTTPException(422, "invalid_credits")
    where = {"student_id": user.id, "course_id": course.id}
    if db.scalar(select(Enrollment.id).filter_by(**where, term_id=term.id)):
        raise HTTPException(409, "duplicate_attempt")
    previous = db.scalar(select(func.max(Enrollment.attempt)).filter_by(**where, kind=body.kind))
    policy = policy_for(db, term)
    row = Enrollment(
        student_id=user.id,
        term_id=term.id,
        course_id=course.id,
        course_revision=course.revision,
        code=course.code,
        title=course.title,
        kind=body.kind,
        requirement=body.requirement,
        credits=credits,
        attempt=(previous or 0) + 1,
        policy_id=policy.id,
        policy_snapshot={"version": policy.version, "rules": policy.rules},
    )
    db.add(row)
    db.commit()
    return EnrollmentView.model_validate(row)
