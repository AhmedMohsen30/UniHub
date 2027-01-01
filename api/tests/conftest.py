import os

# Set before importing the API so pytest always selects the disposable test database.
os.environ["UNIHUB_MODE"] = "test"

from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from api import library_admin, main
from api.db import setting
from api.library_processing import process_job
from api.seed import seed
from api.tests.test_academics import API, login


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


@pytest.fixture
def library(client, db, tmp_path, monkeypatch):
    monkeypatch.setenv("UNIHUB_FILE_ROOT", str(tmp_path))
    # Use the real processor inside the test transaction. Playwright exercises independent sessions.
    monkeypatch.setattr(library_admin, "run_job", lambda row_id: process_job(db, row_id))
    seed(db, setting("UNIHUB_SEED_PASSWORD"))
    login(client, 2)
    department = client.get(API + "/catalog").json()[0]
    token = uuid4().hex
    course = client.post(
        API + "/admin/courses",
        json={
            "title": "Operating Systems",
            "code": "P03-" + token[:12],
            "department_id": department["id"],
            "credits": "3.00",
        },
    )
    assert course.status_code == 201, course.text
    return {
        "title": "P03 " + token,
        "course_id": course.json()["id"],
        "attribution": "Original UniHub synthetic example. No university affiliation.",
        "language": "en",
        "kind": "handout",
        "level": "introductory",
    }
