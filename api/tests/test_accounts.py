import secrets
from time import time

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

from api import main
from api.db import LoginSession, StudentProfile, User, setting
from api.seed import ACCOUNTS, seed


@pytest.fixture
def db():
    with main.engine.connect() as connection:
        transaction = connection.begin()
        with Session(bind=connection, join_transaction_mode="create_savepoint") as session:
            yield session
        transaction.rollback()


@pytest.fixture
def client(db):
    main.app.dependency_overrides[main.database] = lambda: db
    try:
        with TestClient(main.app) as client:
            yield client
    finally:
        main.app.dependency_overrides.clear()


def test_seed_preserves_accounts(db):
    outsider = User(
        email="existing@unihub.example",
        display_name="Existing",
        role="student",
        password_hash="preserved",
        profile=StudentProfile(),
    )
    db.add(outsider)
    seed(db, setting("UNIHUB_SEED_PASSWORD"))
    first = db.scalar(select(User).where(User.email == ACCOUNTS[0][0]))
    first.display_name = "Edited locally"
    db.flush()

    def snapshot():
        return db.execute(
            select(User.id, User.email, User.display_name, User.password_hash, User.role).order_by(
                User.id
            )
        ).all()

    before = snapshot()
    assert seed(db, "a completely different password") == 0
    assert snapshot() == before
    for email, _, role in ACCOUNTS:
        user = db.scalar(select(User).where(User.email == email))
        assert user.role == role
        assert bool(user.profile) == (role == "student")
    assert outsider.password_hash == "preserved"


@pytest.mark.parametrize(
    "index,home,forbidden", [(0, "/dashboard", "/admin"), (2, "/admin", "/dashboard")]
)
def test_session_lifecycle(client, db, index, home, forbidden):
    password = setting("UNIHUB_SEED_PASSWORD")
    seed(db, password)
    result = client.post(
        "/api/v1/sessions", json={"email": ACCOUNTS[index][0], "password": password}
    )
    assert result.status_code == 200
    assert result.json()["home"] == home
    assert "HttpOnly" in result.headers["set-cookie"]
    assert client.get("/api/v1/me").json() == result.json()
    assert client.get("/api/v1" + home).json() == {"items": []}
    assert client.get("/api/v1" + forbidden).status_code == 403
    token = client.cookies.get(main.COOKIE)
    assert client.delete("/api/v1/sessions").status_code == 204
    client.cookies.set(main.COOKIE, token)
    assert client.get("/api/v1/me").status_code == 401


def test_registration_and_expiry(client, db):
    payload = {
        "email": "new@uni.example",
        "display_name": "New Student",
        "password": "disposable-password",
    }
    assert (
        client.post("/api/v1/register", json={**payload, "role": "super_admin"}).status_code == 422
    )
    assert client.post("/api/v1/register", json={**payload, "user_id": 42}).status_code == 422
    result = client.post("/api/v1/register", json=payload)
    assert result.status_code == 201
    assert result.json()["profile"] == {"locale": "en", "timezone": "UTC"}
    assert client.post("/api/v1/register", json=payload).status_code == 409
    assert (
        client.post(
            "/api/v1/sessions", json={"email": payload["email"], "password": "wrong"}
        ).status_code
        == 401
    )
    session = db.get(LoginSession, main.digest(client.cookies.get(main.COOKIE)))
    session.expires_at = int(time()) - 1
    db.commit()
    assert client.get("/api/v1/dashboard").status_code == 401


def test_unreachable_database():
    url = main.engine.url.set(port=1, password=secrets.token_hex(16))
    unreachable = create_engine(url, connect_args={"connect_timeout": 2})
    with Session(unreachable) as session:
        main.app.dependency_overrides[main.database] = lambda: session
        try:
            with TestClient(main.app) as client:
                assert client.get("/api/v1/health").json() == {"api": "ok"}
                result = client.get("/api/v1/health/db")
                assert result.status_code == 503
                assert result.json() == {"detail": "database_unavailable"}
        finally:
            main.app.dependency_overrides.clear()
    unreachable.dispose()
