from argon2 import PasswordHasher
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from api.db import StudentProfile, User, connect, setting

ACCOUNTS = [
    ("salma@unihub.example", "سلمى Hassan", "student"),
    ("omar@unihub.example", "Omar Ali", "student"),
    ("admin@unihub.example", "Demo Admin", "super_admin"),
]


def seed(db: Session, password: str) -> int:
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
