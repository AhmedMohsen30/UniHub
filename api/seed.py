from argon2 import PasswordHasher
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from api.academic_inputs import Rules
from api.db import (
    Course,
    Department,
    Faculty,
    PolicyVersion,
    StudentProfile,
    University,
    User,
    connect,
    setting,
)

ACCOUNTS = [
    ("salma@unihub.example", "سلمى Hassan", "student"),
    ("omar@unihub.example", "Omar Ali", "student"),
    ("admin@unihub.example", "Demo Admin", "super_admin"),
]


def seed_catalog(db: Session) -> None:
    def ensure(model, **fields):
        db.execute(insert(model).values(**fields).on_conflict_do_nothing())
        return db.scalars(select(model.id).filter_by(**fields)).one()

    university = ensure(University, name="UniHub Demo University")
    faculty = ensure(Faculty, university_id=university, name="Computing")
    cs = ensure(Department, faculty_id=faculty, name="Computer Science")
    ensure(Department, faculty_id=faculty, name="Information Systems")
    rules = Rules.model_validate(
        {
            "scale": "4",
            "pass_percent": "50",
            "final_min_percent": "40",
            "rounding": "none",
            "repeat": "latest",
            "bands": [
                {"minimum": "0", "label": "F", "points": "0"},
                {"minimum": "50", "label": "D", "points": "1"},
                {"minimum": "60", "label": "C", "points": "2"},
                {"minimum": "70", "label": "B", "points": "3"},
                {"minimum": "85", "label": "A", "points": "4"},
            ],
        }
    )
    db.execute(
        insert(PolicyVersion)
        .values(
            university_id=university,
            version=1,
            rules=rules.model_dump(mode="json", exclude_none=True),
        )
        .on_conflict_do_nothing()
    )
    db.execute(
        insert(Course)
        .values(department_id=cs, code="CS301", title="Operating Systems", credits=3, demo_key="os")
        .on_conflict_do_nothing()
    )

    db.execute(
        insert(Course)
        .values(department_id=cs, code="CS302", title="Systems Lab", credits=2, demo_key="lab")
        .on_conflict_do_nothing()
    )
    core = db.scalar(select(Course.id).filter_by(demo_key="os"))
    lab = db.scalar(select(Course.id).filter_by(demo_key="lab"))
    if core and lab:
        updated = Rules.model_validate(
            {
                **rules.model_dump(),
                "transcript": {
                    "provenance": "demo",
                    "source": "UniHub synthetic curriculum v2",
                    "failure": "zero",
                    "withdrawn": "exclude",
                    "incomplete": "exclude",
                    "compensation": "none",
                    "plan": {"limit": "18", "required": [core], "prerequisites": {lab: [core]}},
                },
            }
        )
        db.execute(
            insert(PolicyVersion)
            .values(university_id=university, version=2, rules=updated.model_dump(mode="json"))
            .on_conflict_do_nothing()
        )


def seed(db: Session, password: str) -> int:
    seed_catalog(db)
    inserted = 0
    for email, name, role in ACCOUNTS:
        statement = insert(User).values(
            email=email, display_name=name, role=role, password_hash=PasswordHasher().hash(password)
        )
        user_id = db.scalar(
            statement.on_conflict_do_nothing(index_elements=["email"]).returning(User.id)
        )
        if user_id is not None:
            inserted += 1
            if role == "student":
                db.add(StudentProfile(user_id=user_id))
    return inserted


if __name__ == "__main__":
    with Session(connect()) as db, db.begin():
        count = seed(db, setting("UNIHUB_SEED_PASSWORD"))
    print(f"Created {count} synthetic accounts.")
