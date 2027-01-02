import os
from datetime import date, datetime
from decimal import Decimal
from pathlib import Path

from dotenv import dotenv_values
from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    Numeric,
    String,
    UniqueConstraint,
    create_engine,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship
from sqlalchemy.types import BigInteger

ROOT = Path(__file__).resolve().parents[1]
mode = os.getenv("UNIHUB_MODE", "dev")
if mode not in {"dev", "test"}:
    raise ValueError("UNIHUB_MODE must be dev or test")
settings = dotenv_values(ROOT / (".env.test" if mode == "test" else ".env"))


def setting(key: str) -> str:
    value = os.getenv(key) or settings.get(key)
    if not value or value == "REPLACE_LOCALLY":
        raise RuntimeError(f"Configure {key} in the local {mode} settings")
    return value


def connect():
    from sqlalchemy.engine import make_url

    url = make_url(setting("UNIHUB_DATABASE_URL"))
    if url.database != f"unihub_{mode}":
        raise ValueError(f"Expected isolated database unihub_{mode}")
    return create_engine(url, pool_pre_ping=True, connect_args={"connect_timeout": 2})


class Base(DeclarativeBase):
    pass


class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(254), unique=True)
    display_name: Mapped[str]
    password_hash: Mapped[str]
    role: Mapped[str]
    profile: Mapped["StudentProfile | None"] = relationship()


class StudentProfile(Base):
    __tablename__ = "student_profiles"
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), primary_key=True)
    locale: Mapped[str] = mapped_column(default="en")
    timezone: Mapped[str] = mapped_column(default="UTC")
    dashboard_layout: Mapped[dict | None] = mapped_column(JSONB(none_as_null=True))


class LoginSession(Base):
    __tablename__ = "login_sessions"
    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    expires_at: Mapped[int] = mapped_column(BigInteger)


class Record:
    id: Mapped[int] = mapped_column(primary_key=True)
    revision: Mapped[int] = mapped_column(default=1)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class CatalogUnit(Record):
    name: Mapped[str]
    active: Mapped[bool] = mapped_column(default=True)


class University(CatalogUnit, Base):
    __tablename__ = "universities"
    __table_args__ = (UniqueConstraint("name"),)


class Faculty(CatalogUnit, Base):
    __tablename__ = "faculties"
    university_id: Mapped[int] = mapped_column(ForeignKey("universities.id"))
    __table_args__ = (UniqueConstraint("university_id", "name"),)


class Department(CatalogUnit, Base):
    __tablename__ = "departments"
    faculty_id: Mapped[int] = mapped_column(ForeignKey("faculties.id"))
    __table_args__ = (UniqueConstraint("faculty_id", "name"),)


class Course(Record, Base):
    __tablename__ = "courses"
    department_id: Mapped[int] = mapped_column(ForeignKey("departments.id"))
    code: Mapped[str]
    title: Mapped[str]
    credits: Mapped[Decimal] = mapped_column(Numeric(6, 2))
    archived: Mapped[bool] = mapped_column(default=False)
    demo_key: Mapped[str | None] = mapped_column(unique=True)
    __table_args__ = (
        UniqueConstraint("department_id", "code"),
        CheckConstraint("credits > 0"),
    )


class PolicyVersion(Record, Base):
    __tablename__ = "policy_versions"
    university_id: Mapped[int | None] = mapped_column(ForeignKey("universities.id"))
    owner_id: Mapped[int | None] = mapped_column(ForeignKey("student_profiles.user_id"))
    version: Mapped[int]
    rules: Mapped[dict] = mapped_column(JSONB)
    __table_args__ = (
        CheckConstraint("(university_id IS NULL) <> (owner_id IS NULL)"),
        UniqueConstraint("university_id", "version"),
        UniqueConstraint("owner_id", "version"),
    )


class Term(Record, Base):
    __tablename__ = "terms"
    student_id: Mapped[int] = mapped_column(ForeignKey("student_profiles.user_id"))
    academic_year: Mapped[int]
    season: Mapped[str]
    starts_on: Mapped[date | None]
    ends_on: Mapped[date | None]
    university_id: Mapped[int | None] = mapped_column(ForeignKey("universities.id"))
    policy_id: Mapped[int] = mapped_column(ForeignKey("policy_versions.id"))
    __table_args__ = (
        CheckConstraint("season IN ('fall', 'spring', 'summer')"),
        UniqueConstraint("student_id", "academic_year", "season"),
        UniqueConstraint("student_id", "id"),
    )


class AcademicProfile(Record, Base):
    __tablename__ = "academic_profiles"
    student_id: Mapped[int] = mapped_column(ForeignKey("student_profiles.user_id"), unique=True)
    current_term_id: Mapped[int]
    opening_term_id: Mapped[int]
    department_id: Mapped[int | None] = mapped_column(ForeignKey("departments.id"))
    other_department: Mapped[str | None]
    year: Mapped[int]
    target_gpa: Mapped[Decimal | None] = mapped_column(Numeric(8, 4))
    opening_cutoff: Mapped[date | None]
    opening_credits: Mapped[Decimal] = mapped_column(Numeric(8, 2))
    opening_gpa: Mapped[Decimal | None] = mapped_column(Numeric(8, 4))
    opening_points: Mapped[Decimal | None] = mapped_column(Numeric(16, 6))
    __table_args__ = (
        ForeignKeyConstraint(["student_id", "current_term_id"], ["terms.student_id", "terms.id"]),
        ForeignKeyConstraint(["student_id", "opening_term_id"], ["terms.student_id", "terms.id"]),
        CheckConstraint("opening_credits >= 0"),
    )


class Enrollment(Record, Base):
    __tablename__ = "enrollments"
    student_id: Mapped[int]
    term_id: Mapped[int]
    course_id: Mapped[int] = mapped_column(ForeignKey("courses.id"))
    course_revision: Mapped[int]
    code: Mapped[str]
    title: Mapped[str]
    kind: Mapped[str]
    requirement: Mapped[str]
    attempt: Mapped[int]
    credits: Mapped[Decimal] = mapped_column(Numeric(6, 2))
    policy_id: Mapped[int] = mapped_column(ForeignKey("policy_versions.id"))
    policy_snapshot: Mapped[dict] = mapped_column(JSONB)
    official_grade: Mapped[str | None]
    official_status: Mapped[str | None]
    legacy_history: Mapped[bool] = mapped_column(default=False)
    course_target: Mapped[dict | None] = mapped_column(JSONB(none_as_null=True))
    __table_args__ = (
        ForeignKeyConstraint(["student_id", "term_id"], ["terms.student_id", "terms.id"]),
        UniqueConstraint("student_id", "term_id", "course_id"),
        UniqueConstraint("student_id", "id", name="enrollment_owner_id"),
        UniqueConstraint("student_id", "course_id", "kind", "attempt"),
        CheckConstraint("attempt > 0"),
        CheckConstraint("requirement IN ('mandatory', 'elective')"),
        CheckConstraint(
            "(kind = 'official' AND credits > 0) OR "
            "(kind = 'self_study' AND credits = 0 AND official_grade IS NULL)"
        ),
    )


class AcademicRevision(Base):
    __tablename__ = "academic_revisions"
    id: Mapped[int] = mapped_column(primary_key=True)
    student_id: Mapped[int]
    enrollment_id: Mapped[int]
    revision: Mapped[int]
    replaced_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    change: Mapped[str]
    previous: Mapped[dict] = mapped_column(JSONB)
    __table_args__ = (
        ForeignKeyConstraint(["student_id", "enrollment_id"], ["enrollments.student_id", "enrollments.id"]),
        UniqueConstraint("enrollment_id", "revision"),
    )


class MarkComponent(Base):
    __tablename__ = "mark_components"
    id: Mapped[int] = mapped_column(primary_key=True)
    enrollment_id: Mapped[int] = mapped_column(ForeignKey("enrollments.id"), index=True)
    name: Mapped[str] = mapped_column(String(100))
    maximum: Mapped[Decimal] = mapped_column(Numeric(12, 4))
    earned: Mapped[Decimal | None] = mapped_column(Numeric(12, 4))
    state: Mapped[str]
    step: Mapped[Decimal] = mapped_column(Numeric(12, 4))
    minimum: Mapped[Decimal] = mapped_column(Numeric(12, 4))
    is_final: Mapped[bool]
    __table_args__ = (
        CheckConstraint("maximum > 0 AND step > 0 AND mod(maximum, step) = 0"),
        CheckConstraint("minimum BETWEEN 0 AND maximum"),
        CheckConstraint(
            "(state = 'graded' AND earned IS NOT NULL AND earned BETWEEN 0 AND maximum "
            "AND mod(earned, step) = 0) OR (state IN ('pending', 'exempt') AND earned IS NULL)"
        ),
        Index("one_final", "enrollment_id", unique=True, postgresql_where=text("is_final")),
    )


class Resource(Record, Base):
    __tablename__ = "resources"
    course_id: Mapped[int] = mapped_column(ForeignKey("courses.id"), index=True)


class ResourceVersion(Record, Base):
    __tablename__ = "resource_versions"
    resource_id: Mapped[int] = mapped_column(ForeignKey("resources.id"))
    version: Mapped[int]
    title: Mapped[str] = mapped_column(String(180))
    attribution: Mapped[str] = mapped_column(String(500))
    institution_id: Mapped[int | None] = mapped_column(ForeignKey("universities.id"))
    level: Mapped[str]
    language: Mapped[str]
    kind: Mapped[str]
    external_url: Mapped[str | None]
    file_key: Mapped[str | None] = mapped_column(String(32))
    allow_download: Mapped[bool] = mapped_column(default=False)
    status: Mapped[str] = mapped_column(default="draft")
    page_labels: Mapped[list[str | None]] = mapped_column(JSONB, default=list)
    approved_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    approved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    published_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    __table_args__ = (
        UniqueConstraint("resource_id", "version"),
        UniqueConstraint("resource_id", "id"),
        CheckConstraint("version > 0 AND (file_key IS NOT NULL OR external_url IS NOT NULL)"),
        CheckConstraint("kind IN ('lecture', 'book', 'handout', 'reference')"),
        CheckConstraint("level IN ('introductory', 'intermediate', 'advanced')"),
        CheckConstraint("language IN ('ar', 'en')"),
        CheckConstraint("NOT allow_download OR file_key IS NOT NULL"),
        CheckConstraint(
            "status IN ('draft', 'review', 'approved', 'published', 'superseded', 'revoked')"
        ),
        CheckConstraint(
            "(approved_by IS NOT NULL AND approved_at IS NOT NULL) = "
            "(status IN ('approved', 'published', 'superseded', 'revoked'))"
        ),
        CheckConstraint(
            "(published_at IS NOT NULL) = (status IN ('published', 'superseded', 'revoked'))"
        ),
        Index("one_published_resource_version", "resource_id", unique=True,
              postgresql_where=text("status = 'published'")),
    )


class Passage(Base):
    __tablename__ = "passages"
    version_id: Mapped[int] = mapped_column(ForeignKey("resource_versions.id"), primary_key=True)
    # One passage per readable physical page. Both numbers stay stable within a version.
    ordinal: Mapped[int] = mapped_column(primary_key=True)
    page: Mapped[int]
    body: Mapped[str]
    chapter: Mapped[str] = mapped_column(String(180))
    topic: Mapped[str] = mapped_column(String(180))
    lesson: Mapped[str] = mapped_column(String(180))
    __table_args__ = (
        UniqueConstraint("version_id", "page"),
        CheckConstraint("ordinal = page AND page > 0 AND length(body) > 0"),
    )


class ProcessingJob(Record, Base):
    __tablename__ = "processing_jobs"
    version_id: Mapped[int] = mapped_column(ForeignKey("resource_versions.id"))
    processor: Mapped[str]
    status: Mapped[str]
    attempts: Mapped[int] = mapped_column(default=0)
    started_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    error: Mapped[str | None]
    __table_args__ = (
        UniqueConstraint("version_id", "processor"),
        CheckConstraint("attempts >= 0"),
        CheckConstraint("status IN ('queued', 'running', 'ready', 'held', 'failed')"),
    )


class LibraryBookmark(Base):
    __tablename__ = "library_bookmarks"
    student_id: Mapped[int] = mapped_column(ForeignKey("student_profiles.user_id"), primary_key=True)
    version_id: Mapped[int] = mapped_column(ForeignKey("resource_versions.id"), primary_key=True)
    # Zero anchors a browse-only link, which has no physical page.
    page: Mapped[int] = mapped_column(primary_key=True)
    __table_args__ = (CheckConstraint("page >= 0"),)


class Conversation(Record, Base):
    __tablename__ = "conversations"
    student_id: Mapped[int] = mapped_column(ForeignKey("student_profiles.user_id"), unique=True)


class Exchange(Record, Base):
    """One atomic question and reply. References retain the P03 composite locator."""

    __tablename__ = "exchanges"
    conversation_id: Mapped[int] = mapped_column(ForeignKey("conversations.id"), index=True)
    question: Mapped[dict] = mapped_column(JSONB)
    reply: Mapped[dict] = mapped_column(JSONB)
    retrieval: Mapped[dict] = mapped_column(JSONB)


class ActionProposal(Record, Base):
    __tablename__ = "action_proposals"
    student_id: Mapped[int] = mapped_column(ForeignKey("student_profiles.user_id"), index=True)
    conversation_id: Mapped[int] = mapped_column(ForeignKey("conversations.id"))
    message_id: Mapped[int] = mapped_column(ForeignKey("exchanges.id"))
    message_revision: Mapped[int]
    kind: Mapped[str]
    payload: Mapped[dict] = mapped_column(JSONB)
    source_revisions: Mapped[dict[str, int]] = mapped_column(JSONB)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    state: Mapped[str] = mapped_column(default="pending")
    __table_args__ = (
        CheckConstraint("kind = 'save_note'"),
        CheckConstraint("state IN ('pending', 'cancelled', 'confirmed')"),
    )


class Note(Base):
    __tablename__ = "notes"
    id: Mapped[int] = mapped_column(primary_key=True)
    proposal_id: Mapped[int] = mapped_column(ForeignKey("action_proposals.id"), unique=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
