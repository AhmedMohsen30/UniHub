import os
from pathlib import Path

from dotenv import dotenv_values
from sqlalchemy import ForeignKey, String, create_engine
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


class LoginSession(Base):
    __tablename__ = "login_sessions"
    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    expires_at: Mapped[int] = mapped_column(BigInteger)
