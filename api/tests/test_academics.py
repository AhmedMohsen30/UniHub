from decimal import Decimal

import pytest
from sqlalchemy import select

from api.db import Course, Enrollment, setting
from api.seed import ACCOUNTS, seed

API = "/api/v1"
RULES: dict = {
    "scale": "5",
    "pass_percent": "55",
    "final_min_percent": "20",
    "rounding": "none",
    "repeat": "highest",
    "bands": [
        {"label": "F", "minimum": "0", "points": "0"},
        {"label": "P", "minimum": "55", "points": "5"},
    ],
}
TERM = {"academic_year": 2026, "season": "summer", "university_id": None, "personal_rules": RULES}
PROFILE = {
    **TERM,
    "expected_revision": 0,
    "other_department": "Robotics",
    "year": 2,
    "opening_credits": "18.5",
    "opening_points": "80.25",
    "opening_gpa": "4.34",
    "target_gpa": "4.8",
}


def login(client, index):
    res = client.post(
        API + "/sessions",
        json={"email": ACCOUNTS[index][0], "password": setting("UNIHUB_SEED_PASSWORD")},
    )
    assert res.status_code == 200
    return res.json()["id"]


@pytest.fixture
def catalog(client, db):
    seed(db, setting("UNIHUB_SEED_PASSWORD"))
    login(client, 2)
    department = client.get(API + "/catalog").json()[0]
    definition = {
        "code": "ai401",
        "title": "Robotics",
        "credits": "2.50",
        "department_id": department["id"],
    }
    res = client.post(API + "/admin/courses", json=definition)
    assert res.status_code == 201
    assert res.json()["resource_count"] == 0
    assert client.post(API + "/admin/courses", json=definition).status_code == 409
    assert (
        client.post(API + "/admin/courses", json={**definition, "credits": "0"}).status_code == 422
    )
    return res.json(), definition, department


def attempt(course, term):
    return {
        "term_id": term,
        "course_id": course["id"],
        "course_revision": course["revision"],
        "kind": "official",
        "requirement": "mandatory",
        "credits": course["credits"],
    }


def test_summer_and_owner_boundary(client, db, catalog):
    course, definition, _ = catalog
    student = login(client, 0)
    path = API + "/admin/courses"
    item = path + f"/{course['id']}"
    assert client.post(path, json=definition).status_code == 403
    assert client.patch(item, json={**definition, "expected_revision": 1}).status_code == 403
    assert client.post(item + "/archive", json={"expected_revision": 1}).status_code == 403
    assert client.get(API + "/courses?q=robot").json() == [course]
    profile = client.patch(API + "/me", json=PROFILE)
    assert profile.status_code == 200
    assert client.patch(API + "/me", json=PROFILE).status_code == 409
    payload = attempt(course, profile.json()["current_term_id"])
    url = API + "/me/enrollments"
    assert client.post(url, json={**payload, "course_revision": 2}).status_code == 409
    for invalid in [{"credits": x} for x in ("0", "-1", "2", "NaN", "2.501")] + [
        {"alias": "private"},
        {"student_id": student},
        {"attempt": 2},
        {"policy_id": 1},
        {"official_grade": "A"},
        {"kind": "self_study"},
    ]:
        assert client.post(url, json={**payload, **invalid}).status_code == 422
    response = client.post(url, json=payload)
    assert response.status_code == 201
    row = response.json()
    assert row["student_id"] == student and row["attempt"] == 1
    assert row["policy_snapshot"]["rules"] == RULES
    assert client.post(url, json=payload).status_code == 409
    assert (
        client.post(url, json={**payload, "kind": "self_study", "credits": "0"}).status_code == 409
    )
    db.expire_all()
    assert client.get(url).json() == [row]
    assert client.get(API + "/me/academics").json() == profile.json()
    assert client.get(API + "/me/terms").json()[0]["season"] == "summer"
    assert (
        client.patch(
            API + "/me", json={**PROFILE, "expected_revision": 1, "opening_credits": "19"}
        ).status_code
        == 409
    )
    assert client.get(API + "/me/academics").json() == profile.json()
    login(client, 1)
    assert client.get(url + f"/{row['id']}").status_code == 404
    assert client.post(url, json=payload).status_code == 404
    assert client.get(url).json() == client.get(API + "/me/terms").json() == []
    assert client.get(API + "/me/academics").json() is None
    assert RULES not in [d["policy"]["rules"] for d in client.get(API + "/catalog").json()]
    login(client, 2)
    assert client.get(url).status_code == 403


def test_history_and_retries(client, db, catalog):
    course, definition, department = catalog
    login(client, 0)
    term = client.patch(API + "/me", json=PROFILE).json()["current_term_id"]
    url = API + "/me/enrollments"
    payload = attempt(course, term)
    first = client.post(url, json=payload).json()
    # Historical fixture only. No grade-writing endpoint is part of P01.
    db.get(Enrollment, first["id"]).official_grade = "P"
    db.commit()
    before = client.get(API + "/me/terms").json()[0]
    change = {
        "university_id": department["university_id"],
        "department_id": department["id"],
        "year": 3,
        "expected_revision": 1,
        "academic_year": 2026,
        "season": "summer",
        "target_gpa": "3.9",
    }
    assert client.patch(API + "/me", json=change).status_code == 409
    change.update(academic_year=2027, season="fall")
    profile = client.patch(API + "/me", json=change).json()
    assert profile["revision"] == 2 and profile["opening_term_id"] == term
    assert Decimal(profile["opening_points"]) == Decimal("80.25")
    assert client.get(API + "/me/terms").json()[-1] == before
    assert client.get(url + f"/{first['id']}").json() == {**first, "official_grade": "P"}
    retry = client.post(url, json=attempt(course, profile["current_term_id"])).json()
    assert retry["attempt"] == 2 and retry["policy_id"] != first["policy_id"]
    assert retry["policy_snapshot"]["rules"] == department["policy"]["rules"]
    spring = {
        **TERM,
        "season": "spring",
        "academic_year": 2027,
        "personal_rules": {**RULES, "repeat": "all"},
    }
    result = client.post(API + "/me/terms", json=spring)
    assert result.status_code == 201 and result.json()["version"] == 2
    assert client.post(API + "/me/terms", json=spring).status_code == 409
    assert client.post(API + "/me/terms", json={**TERM, "season": "spring"}).status_code == 409
    study = {
        **attempt(course, result.json()["id"]),
        "kind": "self_study",
        "credits": "0",
        "requirement": "elective",
    }
    saved = client.post(url, json=study).json()
    assert Decimal(saved["credits"]) == 0 and saved["attempt"] == 1
    login(client, 2)
    path = API + f"/admin/courses/{course['id']}"
    edit = {**definition, "title": "New title", "expected_revision": 1}
    assert client.patch(path, json=edit).json()["revision"] == 2
    assert client.patch(path, json=edit).status_code == 409
    assert client.post(path + "/archive", json={"expected_revision": 2}).json()["archived"]
    login(client, 0)
    assert client.get(API + "/courses?q=AI401").json() == []
    assert client.post(url, json=payload).status_code == 404
    assert client.get(url + f"/{first['id']}").json() == {**first, "official_grade": "P"}


def test_invalid_onboarding_is_atomic(client, catalog):
    _, _, dept = catalog
    login(client, 0)
    for invalid in [
        {"university_id": dept["university_id"]},
        {"department_id": dept["id"]},
        {"personal_rules": None},
        {"personal_rules": {**RULES, "bands": RULES["bands"] * 2}},
        {"target_gpa": "5.1"},
        {"opening_points": "100"},
        {"opening_credits": "-1"},
        {"season": "winter"},
        {"personal_rules": {**RULES, "scale": "-1"}},
    ]:
        assert client.patch(API + "/me", json={**PROFILE, **invalid}).status_code == 422
    assert client.get(API + "/me/terms").json() == []


def test_seed_keeps_edited_demo(db):
    seed(db, setting("UNIHUB_SEED_PASSWORD"))
    course = db.scalars(select(Course).filter_by(demo_key="os")).one()
    assert course.title == "Operating Systems"
    course.code = "RENAMED"
    course.archived = True
    db.flush()
    seed(db, setting("UNIHUB_SEED_PASSWORD"))
    db.expire_all()
    assert db.scalars(select(Course).filter_by(demo_key="os")).one().archived
    assert db.scalar(select(Course).filter_by(code="CS301")) is None
