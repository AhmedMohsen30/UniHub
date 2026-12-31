import os

# Set before importing the API so pytest always selects the disposable test database.
os.environ["UNIHUB_MODE"] = "test"

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from api import main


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
