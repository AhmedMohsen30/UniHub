import json
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path

import pytest

from api.academic_inputs import Rules
from api.db import Enrollment, setting
from api.final_score import JustPass, Percentage, SavedComponent, final_score, first_mark
from api.seed import seed
from api.tests.test_academics import API, RULES, attempt, login

CASES = json.loads(
    (Path(__file__).parents[2] / "examples/demo.json").read_text(encoding="utf-8"),
    parse_float=Decimal,
)["gradeCases"]
WORK = {
    "name": "Lab",
    "maximum": "40",
    "earned": "30",
    "state": "graded",
    "step": "1",
    "is_final": False,
}
FINAL = {"name": "Final", "maximum": "60", "state": "pending", "step": "1", "is_final": True}
SHEET = {"expected_revision": 1, "total": "100", "components": [WORK, FINAL]}
REQUEST = {"revision": 2, "kind": "percent", "value": "85"}


@pytest.mark.parametrize("case", CASES, ids=lambda case: case["id"])
def test_grade_case(case):
    passing = Decimal(case["passPoints"]) * 100 / case["total"]
    rules = {
        "scale": "4",
        "pass_percent": passing,
        "final_min_percent": "0",
        "repeat": "latest",
        "rounding": "none",
        "bands": [
            {"minimum": 0, "label": "F", "points": 0},
            {"minimum": passing, "label": "P", "points": 4},
        ],
    }
    work_max = case["total"] - case["finalMax"] - len(case["pending"])
    rows = [
        {**WORK, "maximum": work_max, "earned": case["earned"]},
        *[
            {**WORK, "name": name, "maximum": 1, "earned": None, "state": "pending"}
            for name in case["pending"]
        ],
        {
            **FINAL,
            "maximum": case["finalMax"],
            "step": case["step"],
            "minimum": case["finalMinimum"],
        },
    ]
    parts = [SavedComponent.model_validate(dict(row, id=i)) for i, row in enumerate(rows, 1)]
    target = (
        JustPass(kind="just_pass", revision=1)
        if case["targetPercent"] is None
        else Percentage(kind="percent", value=case["targetPercent"], revision=1)
    )
    result = final_score(parts, {"version": 1, "rules": rules}, target)
    if isinstance(case["expected"], str):
        assert result["status"] == case["expected"]
        if case["pending"]:
            assert result["missing"] == [2] and "requiredFinal" not in result
    else:
        assert result["status"] == "attainable"
        assert Decimal(result["requiredFinal"]) == case["expected"]


@pytest.mark.parametrize("rounding", ["none", "half_up"])
def test_first_increment_against_enumeration(rounding):
    rules = Rules.model_validate(dict(RULES, rounding=rounding))
    for step in map(Decimal, ["1", ".5", ".25", ".1"]):
        for threshold in map(Decimal, ["0", "47", "50.2", "85", "112.5"]):
            for minimum in map(Decimal, ["0", "24.125"]):
                earned = Decimal("47.25")
                for i in range(1000):
                    mark = i * step
                    points = earned + mark
                    if rounding == "half_up":
                        points = points.quantize(Decimal(1), rounding=ROUND_HALF_UP)
                    if mark >= minimum and points >= threshold:
                        assert first_mark(earned, threshold, minimum, step, rules) == mark
                        break
                else:
                    pytest.fail("enumeration bound was too low")


@pytest.fixture
def enrolled(client, db):
    seed(db, setting("UNIHUB_SEED_PASSWORD"))
    login(client, 0)
    dept = client.get(API + "/catalog").json()[0]
    course = client.get(API + "/courses?q=CS301").json()[0]

    def create(year=2040, kind="official"):
        term = client.post(
            API + "/me/terms",
            json={
                "academic_year": year,
                "season": "spring",
                "university_id": dept["university_id"],
            },
        ).json()
        payload = attempt(course, term["id"])
        if kind == "self_study":
            payload.update(kind=kind, credits="0")
        url = API + "/me/enrollments"
        res = client.post(url, json=payload)
        assert res.status_code == 201
        return url + "/" + str(res.json()["id"])

    return create


def test_saved_target_revision_retakes_outcomes_and_privacy(client, db, enrolled):
    url = enrolled()
    marks, target = url + "/marks", url + "/target"
    dept = client.get(API + "/catalog").json()[0]
    profile = client.patch(API + "/me", json={
        "expected_revision": 0, "academic_year": 2040, "season": "spring",
        "year": 3, "department_id": dept["id"], "university_id": dept["university_id"],
        "target_gpa": "3.5",
    })
    assert profile.status_code == 200, profile.text
    before_profile = profile.json()
    assert Decimal(before_profile["target_gpa"]) == Decimal("3.5")
    row = db.get(Enrollment, int(url.split("/")[-1]))
    row.official_grade = "B"
    db.commit()
    before = client.put(marks, json=SHEET).json()
    for choice in [REQUEST, {**REQUEST, "value": "95"}, {"kind": "just_pass", "revision": 2}]:
        assert client.post(target, json=choice).status_code == 200
    assert client.get(marks).json() == before
    assert before["saved_target"] is None
    dashboard = API + "/me/dashboard"
    assert client.get(dashboard).json()["targets"] == []

    assert client.put(target, json={**REQUEST, "kind": "band", "value": "unknown"}).status_code == 422
    added = client.put(target, json=REQUEST).json()
    assert added["saved_target"]["choice"] == {"kind": "percent", "value": "85"}
    assert added["saved_target"]["result"]["requiredFinal"] == "55"
    assert added["components"] == before["components"]
    assert added["enrollment"]["official_grade"] == before["enrollment"]["official_grade"] == "B"
    assert client.get(API + "/me/academics").json() == before_profile
    assert client.put(target, json=REQUEST).status_code == 409
    assert client.request("DELETE", target, json={"expected_revision": 2}).status_code == 409
    assert client.put(marks, json={**SHEET, "expected_revision": 2}).status_code == 409

    client.delete(API + "/sessions")
    login(client, 0)
    assert client.get(marks).json() == added
    earned = {**WORK, "earned": "27"}
    updated = client.put(
        marks, json={**SHEET, "expected_revision": 3, "components": [earned, FINAL]}
    ).json()
    assert updated["saved_target"]["result"]["requiredFinal"] == "58"
    pending = client.put(marks, json={
        **SHEET, "expected_revision": 4,
        "components": [{**WORK, "earned": None, "state": "pending"}, FINAL],
    }).json()
    assert pending["saved_target"]["result"]["status"] == "pending"
    assert pending["saved_target"]["result"]["missing"] == [pending["components"][0]["id"]]
    assert client.get(dashboard).json()["targets"] == [{
        "enrollment_id": row.id, **pending["saved_target"], "blocked_components": ["Lab"],
    }]
    completed = client.put(marks, json={
        **SHEET, "expected_revision": 5,
        "components": [earned, {**FINAL, "earned": "55", "state": "graded"}],
    }).json()
    result = completed["saved_target"]["result"]
    assert result["status"] == "complete" and result["actualPoints"] == "82"
    assert result["passed"] and not result["targetMet"]

    retake = enrolled(year=2041)
    assert client.get(retake + "/marks").json()["saved_target"] is None
    next_target = client.put(retake + "/target", json={
        "kind": "band", "value": "A", "revision": 1,
    }).json()
    assert next_target["saved_target"]["choice"] == {"kind": "band", "value": "A"}
    assert next_target["saved_target"]["result"]["status"] == "empty"
    assert client.get(marks).json()["saved_target"]["choice"] == added["saved_target"]["choice"]
    self_study = enrolled(year=2042, kind="self_study")
    assert client.put(self_study + "/target", json={**REQUEST, "revision": 1}).status_code == 422

    login(client, 1)
    assert client.put(target, json={**REQUEST, "revision": 6}).status_code == 404
    assert client.request("DELETE", target, json={"expected_revision": 6}).status_code == 404
    assert client.get(marks).status_code == 404
    login(client, 0)
    changed = client.put(target, json={"kind": "just_pass", "revision": 6}).json()
    assert changed["saved_target"]["choice"] == {"kind": "just_pass"}
    assert changed["saved_target"]["result"]["targetMet"] is True
    cleared = client.request("DELETE", target, json={"expected_revision": 7}).json()
    assert cleared["revision"] == 8 and cleared["saved_target"] is None
    assert cleared["components"] == completed["components"]
    assert client.get(retake + "/marks").json() == next_target
    assert client.get(API + "/me/academics").json() == before_profile


def test_preview_and_permissions(client, db, enrolled):
    url = enrolled()
    marks, preview = url + "/marks", url + "/target"
    assert client.get(marks).json()["summary"]["status"] == "empty"
    record = db.get(Enrollment, int(url.split("/")[-1]))
    record.official_grade = "B"
    db.commit()
    saved = client.put(marks, json=SHEET)
    assert saved.status_code == 200
    before = saved.json()
    assert before["revision"] == 2 and before["summary"]["status"] == "ready"
    assert "requiredFinal" not in before["summary"]
    for kind, value, expected in [
        ("percent", "85", "55"),
        ("percent", "95", "65"),
        ("just_pass", None, "24"),
        ("band", "A", "55"),
        ("percent", "10", "24"),
    ]:
        payload = {"revision": 2, "kind": kind}
        if value:
            payload["value"] = value
        response = client.post(preview, json=payload)
        assert response.status_code == 200
        result = response.json()
        assert result["requiredFinal"] == expected
        assert result["passPoints"] == "50" and result["finalMinimum"] == "24"
        if value == "95":
            assert result["status"] == "impossible" and result["shortfall"] == "5"
        else:
            assert result["status"] == "attainable"
    invalid_targets: list[dict] = [
        {"kind": "just_pass"},
        {"kind": "band", "value": "ZZ"},
        {"value": "101"},
        {"student_id": 4},
        {"value": "-0.1"},
    ]
    for invalid in invalid_targets:
        assert client.post(preview, json={**REQUEST, **invalid}).status_code == 422
    assert client.post(preview, json={**REQUEST, "revision": 1}).status_code == 409
    assert (
        client.put(marks, json={**SHEET, "components": [dict(WORK, earned=0), FINAL]}).status_code
        == 409
    )
    assert client.get(marks).json() == before
    assert client.get(url).json()["official_grade"] == "B"
    study = enrolled(2041, "self_study")
    for path, status in [(study, 422), (url, 404), (url, 403)]:
        if status != 422:
            login(client, 1 if status == 404 else 2)
        assert client.get(path + "/marks").status_code == status
        assert client.put(path + "/marks", json=SHEET).status_code == status
        assert client.post(path + "/target", json=REQUEST).status_code == status


def test_distribution_atomic_validation(client, enrolled):
    marks = enrolled() + "/marks"
    initial = client.put(marks, json=SHEET).json()
    for parts in [
        [WORK],
        [WORK, dict(FINAL, is_final=False)],
        [dict(WORK, is_final=True), FINAL],
        [FINAL, FINAL],
        [WORK, WORK],
        [],
        *[
            [dict(WORK, **changes), FINAL]
            for changes in (
                {"maximum": 41},
                {"maximum": 0},
                {"earned": -1},
                {"earned": 41},
                {"earned": None},
                {"earned": "30.5"},
                {"step": 0},
                {"step": 3},
                {"minimum": 41},
                {"state": "exempt"},
                {"state": "pending"},
                {"name": " "},
                {"name": "bad\0name"},
                {"maximum": "NaN"},
                {"step": "0.00001"},
            )
        ],
    ]:
        assert (
            client.put(marks, json=dict(SHEET, expected_revision=2, components=parts)).status_code
            == 422
        )
    assert client.get(marks).json() == initial


def test_unresolved_and_complete(client, enrolled):
    path = enrolled()
    for revision, work, final, status in [
        (1, dict(WORK, state="pending", earned=None), FINAL, "pending"),
        (2, dict(WORK, earned="0"), FINAL, "attainable"),
        (3, dict(WORK, state="exempt", earned=None), FINAL, "exempt"),
        (4, dict(WORK, minimum="31"), FINAL, "impossible"),
        (5, WORK, dict(FINAL, minimum="25.2", step=".5"), "attainable"),
        (6, WORK, dict(FINAL, state="graded", earned=23), "complete"),
        (7, WORK, dict(FINAL, state="graded", earned=55), "complete"),
    ]:
        data = dict(SHEET, expected_revision=revision, components=[work, final])
        saved = client.put(path + "/marks", json=data).json()
        first = saved["components"][0]["id"]
        result = client.post(
            path + "/target", json={"revision": revision + 1, "kind": "just_pass"}
        ).json()
        assert result["status"] == status
        if status != "attainable":
            assert "requiredFinal" not in result
        if status in ("pending", "exempt"):
            assert result["missing" if status == "pending" else "exempt"] == [first]
        elif status == "impossible":
            assert result["hurdles"] == [{"id": first, "shortfall": "1"}]
        elif status == "attainable":
            assert result["requiredFinal"] == ("50" if revision == 2 else "25.5")
        else:
            assert saved["summary"]["status"] == "complete"
            assert result["passed"] == (revision == 7)
            assert result["actualBand"] == ("A" if revision == 7 else "D")
            assert result["finalShortfall"] == ("0" if revision == 7 else "1")


def test_snapshot_rounding_and_unsupported(client, db, enrolled):
    path = enrolled()
    row = db.get(Enrollment, int(path.split("/")[-1]))
    saved = row.policy_snapshot
    parts = [dict(WORK, earned="30.25", step=".25"), dict(FINAL, step=".25")]
    client.put(path + "/marks", json=dict(SHEET, components=parts))
    for rounding, expected in [("none", "54.75"), ("half_up", "54.25"), ("weighted", None)]:
        row.policy_snapshot = dict(saved, rules=dict(saved["rules"], rounding=rounding))
        db.commit()
        result = client.post(path + "/target", json=REQUEST).json()
        if expected:
            assert result["requiredFinal"] == expected
        else:
            assert result == {"status": "unsupported", "revision": 2}
