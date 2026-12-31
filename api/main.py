import hashlib
import secrets
import time
from collections.abc import Iterator
from typing import Annotated, Literal

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from fastapi import APIRouter, Cookie, Depends, FastAPI, HTTPException, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints
from sqlalchemy import delete, select, text
from sqlalchemy.exc import IntegrityError, OperationalError
from sqlalchemy.orm import Session

from api.db import LoginSession, StudentProfile, User, connect

app = FastAPI(title="UniHub")
api = APIRouter(prefix="/api/v1")
engine = connect()
hasher = PasswordHasher()
dummy_hash = hasher.hash(secrets.token_hex(32))
COOKIE = "unihub_session"
TTL = 8 * 3600


def database() -> Iterator[Session]:
    with Session(engine) as db:
        yield db


Db = Annotated[Session, Depends(database)]
Token = Annotated[str | None, Cookie(alias=COOKIE)]


class Credentials(BaseModel):
    model_config = ConfigDict(extra="forbid")
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class Registration(Credentials):
    display_name: Annotated[
        str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)
    ]
    password: str = Field(min_length=10, max_length=128)
    role: Literal["student"] = "student"


def digest(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def current(db: Db, token: Token = None) -> User:
    if token:
        user = db.scalar(
            select(User)
            .join(LoginSession)
            .where(LoginSession.token_hash == digest(token), LoginSession.expires_at > time.time())
        )
        if user:
            return user
    raise HTTPException(401, "signed_out")


Owner = Annotated[User, Depends(current)]


def account(user: User):
    return {
        "id": user.id,
        "email": user.email,
        "display_name": user.display_name,
        "role": user.role,
        "home": "/dashboard" if user.role == "student" else "/admin",
        "profile": {"locale": user.profile.locale, "timezone": user.profile.timezone}
        if user.profile
        else None,
    }


def issue_session(user: User, db: Session, response: Response):
    token = secrets.token_urlsafe(32)
    db.add(
        LoginSession(user_id=user.id, token_hash=digest(token), expires_at=int(time.time()) + TTL)
    )
    db.commit()
    response.set_cookie(
        COOKIE, token, httponly=True, samesite="strict", max_age=TTL, path="/api/v1"
    )
    return account(user)


@app.exception_handler(OperationalError)
async def offline(request, exc):
    return JSONResponse(status_code=503, content={"detail": "database_unavailable"})


@app.exception_handler(RequestValidationError)
async def invalid_input(request, exc):
    return JSONResponse(status_code=422, content={"detail": "invalid_input"})


@app.middleware("http")
async def private_response(request, call_next):
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    return response


@api.get("/health")
def health():
    return {"api": "ok"}


@api.get("/health/db")
def db_health(db: Db):
    db.execute(text("SELECT 1"))
    return {"database": "ok"}


@api.post("/register", status_code=201)
def register(body: Registration, db: Db, response: Response):
    user = User(
        email=body.email.lower(),
        display_name=body.display_name,
        password_hash=hasher.hash(body.password),
        role="student",
        profile=StudentProfile(),
    )
    db.add(user)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "email_in_use")
    return issue_session(user, db, response)


@api.post("/sessions")
def login(body: Credentials, db: Db, response: Response):
    user = db.scalar(select(User).where(User.email == body.email.lower()))
    try:
        hasher.verify(user.password_hash if user else dummy_hash, body.password)
    except VerifyMismatchError:
        raise HTTPException(401, "invalid_credentials")
    if not user:
        raise HTTPException(401, "invalid_credentials")
    return issue_session(user, db, response)


@api.delete("/sessions", status_code=204)
def logout(db: Db, response: Response, token: Token = None):
    if token:
        db.execute(delete(LoginSession).where(LoginSession.token_hash == digest(token)))
        db.commit()
    response.delete_cookie(COOKIE, path="/api/v1")


@api.get("/me")
def me(user: Owner):
    return account(user)


@api.get("/dashboard")
def student_home(user: Owner):
    if user.role != "student":
        raise HTTPException(403, "wrong_role")
    return {"items": []}


@api.get("/admin")
def admin_home(user: Owner):
    if user.role != "super_admin":
        raise HTTPException(403, "wrong_role")
    return {"items": []}


app.include_router(api)
