from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError

from api.academic_inputs import CourseEdit, CourseInput, Revision
from api.auth import Db, Owner
from api.db import (
    Course,
    Department,
    Faculty,
    PolicyVersion,
    Resource,
    ResourceVersion,
    University,
    User,
)

router = APIRouter()


def admin(user: Owner) -> User:
    if user.role != "super_admin":
        raise HTTPException(403, "wrong_role")
    return user


Admin = Annotated[User, Depends(admin)]
units = (
    select(Department, Faculty, University)
    .join(Faculty, Department.faculty_id == Faculty.id)
    .join(University, Faculty.university_id == University.id)
    .where(Department.active, Faculty.active, University.active)
)


@router.get("/catalog")
def catalog(db: Db, user: Owner):
    policies = db.scalars(
        select(PolicyVersion)
        .where(PolicyVersion.university_id.is_not(None))
        .order_by(PolicyVersion.version)
    )
    latest = {
        p.university_id: {"id": p.id, "version": p.version, "rules": p.rules} for p in policies
    }
    return [
        {
            "id": d.id,
            "name": d.name,
            "faculty_id": f.id,
            "faculty": f.name,
            "university_id": u.id,
            "university": u.name,
            "policy": latest.get(u.id),
        }
        for d, f, u in db.execute(units.order_by(University.name, Faculty.name, Department.name))
    ]


published_counts = (
    select(Resource.course_id, func.count().label("total"))
    .join(ResourceVersion, ResourceVersion.resource_id == Resource.id)
    .where(ResourceVersion.status == "published")
    .group_by(Resource.course_id)
    .subquery()
)


def course_view(c: Course, resource_count: int):
    return {
        "id": c.id,
        "revision": c.revision,
        "code": c.code,
        "title": c.title,
        "department_id": c.department_id,
        "credits": str(c.credits),
        "archived": c.archived,
        "resource_count": resource_count,
    }


@router.get("/courses")
def courses(db: Db, user: Owner, q: str = ""):
    active = units.with_only_columns(Department.id, maintain_column_froms=True)
    query = (
        select(Course, func.coalesce(published_counts.c.total, 0))
        .outerjoin(published_counts, published_counts.c.course_id == Course.id)
        .where(Course.department_id.in_(active))
    )
    if user.role != "super_admin":
        query = query.where(~Course.archived)
    if q.strip():
        query = query.where(
            or_(
                Course.title.icontains(q.strip(), autoescape=True),
                Course.code.icontains(q.strip(), autoescape=True),
            )
        )
    return [
        course_view(c, count) for c, count in db.execute(query.order_by(Course.title, Course.id))
    ]


def save_course(db: Db, course: Course, body: CourseInput):
    if not db.scalar(units.where(Department.id == body.department_id)):
        raise HTTPException(422, "invalid_department")
    course.code = body.code.upper()
    course.title = body.title
    course.credits = body.credits
    course.department_id = body.department_id
    db.add(course)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "duplicate_code")
    return updated_course_view(db, course)


def updated_course_view(db: Db, course: Course):
    total = db.scalar(
        select(published_counts.c.total).where(published_counts.c.course_id == course.id)
    )
    return course_view(course, total or 0)


@router.post("/admin/courses", status_code=201)
def create_course(db: Db, user: Admin, body: CourseInput):
    return save_course(db, Course(), body)


def edit_course(db: Db, course_id: int, body: Revision) -> Course:
    course = db.get(Course, course_id, with_for_update=True)
    if not course:
        raise HTTPException(404, "unknown_course")
    if course.revision != body.expected_revision or course.archived:
        raise HTTPException(409, "stale")
    course.revision += 1
    return course


@router.patch("/admin/courses/{course_id}")
def update_course(db: Db, user: Admin, course_id: int, body: CourseEdit):
    return save_course(db, edit_course(db, course_id, body), body)


@router.post("/admin/courses/{course_id}/archive")
def archive_course(db: Db, user: Admin, course_id: int, body: Revision):
    course = edit_course(db, course_id, body)
    course.archived = True
    db.commit()
    return updated_course_view(db, course)
