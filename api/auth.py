import hashlib
import time
from collections.abc import Iterator
from typing import Annotated

from fastapi import Cookie, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from api.db import LoginSession, User, connect

engine = connect()
COOKIE = "unihub_session"
TTL = 8 * 3600


def database() -> Iterator[Session]:
    with Session(engine) as db:
        yield db


Db = Annotated[Session, Depends(database)]
Token = Annotated[str | None, Cookie(alias=COOKIE)]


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
