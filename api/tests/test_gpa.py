from decimal import Decimal

import pytest

from api.academic_inputs import Rules
from api.db import Enrollment, setting
from api.gpa import reconcile, target
from api.seed import seed
from api.tests.test_academics import API, RULES, TERM, attempt, login
from api.tests.test_marks import FINAL, SHEET, WORK

ME = API + "/me"
GPA = ME + "/gpa"
ENROLL = ME + "/enrollments/"


@pytest.fixture
def setup(client, db):
    seed(db, setting("UNIHUB_SEED_PASSWORD"))
    login(client, 0)
    dept = client.get(API + "/catalog").json()[0]
    courses = [client.get(API + "/courses?q=" + code).json()[0] for code in ("CS301", "CS302")]
    profile = {
        "academic_year": 2032,
        "season": "summer",
        "department_id": dept["id"],
        "university_id": dept["university_id"],
        "year": 2,
        "expected_revision": 0,
        "target_gpa": "3.70",
    }
    return profile, courses, dept["policy"]["rules"]


def enroll(client, course, term, study=False):
    data = attempt(course, term)
    if study:
        data.update(kind="self_study", credits="0")
    response = client.post(ENROLL[:-1], json=data)
    assert response.status_code == 201, response.text
    return response.json()["id"]


def result(client, key, grade, revision=1, status="passed"):
    response = client.put(
        ENROLL + str(key) + "/result",
        json={
            "expected_revision": revision,
            "status": status,
            "grade": grade,
        },
    )
    assert response.status_code == 200, response.text
    return response.json()["revision"]


def scenario(client, **data):
    response = client.post(GPA + "/scenarios", json=data)
    assert response.status_code == 200, response.text
    return response.json()


def test_weighting_retake_and_private_scenarios(client, setup):
    profile, courses, _ = setup
    term = client.patch(ME, json=profile).json()["current_term_id"]
    assert client.get(GPA).json()["summary"]["gpa"] is None
    first, second = [enroll(client, course, term) for course in courses]
    result(client, first, "A")
    result(client, second, "B")
    before = client.get(GPA).json()
    summary = before["summary"]
    assert (summary["quality_points"], summary["credits"], summary["gpa"]) == ("18", "5", "3.60")
    assert summary["origins"] == ["demo"]
    assert scenario(client, future_credits=5)["summary"]["target"] == {
        "state": "required",
        "average": "3.80",
    }
    assert (
        scenario(client, goal="4.1", future_credits=5)["summary"]["target"]["state"] == "infeasible"
    )
    assert scenario(client, goal="3.60")["summary"]["target"]["state"] == "met"
    new = {"enrollment_id": second, "grade": "A", "status": "passed", "retake": True}
    preview = scenario(client, attempts=[new])
    assert preview["summary"]["gpa"] == "4.00" and preview["summary"]["credits"] == "5"
    assert preview["attempts"][0]["retake"] and preview["attempts"][2]["reason"] == "replaced"
    assert client.get(GPA).json() == before
    assert client.get(ENROLL + str(second) + "/revisions").json()["revision"] == 2

    # P09 has no quiz table yet. A synthetic perfect practice result cannot enter the transcript.
    practice = {"practice_score": 100, "expected_revision": 2, "grade": "A", "status": "passed"}
    assert client.put(ENROLL + str(second) + "/result", json=practice).status_code == 422
    earlier = client.post(ME + "/terms", json=TERM).json()["id"]
    private = enroll(client, courses[0], earlier, True)
    assert (
        client.put(
            ENROLL + str(private) + "/result",
            json={"expected_revision": 1, "status": "passed", "grade": "P"},
        ).status_code
        == 422
    )
    assert client.get(GPA).json()["summary"] == summary
    assert client.get(GPA).json()["attempts"][-1]["reason"] == "self_study"
    assert client.get(ME + "/dashboard").json()["gpa_exclusions"] == ["self_study"]
    login(client, 1)
    assert client.get(ENROLL + str(second) + "/revisions").status_code == 404
    assert client.post(GPA + "/scenarios", json={"attempts": [new]}).status_code == 404
    assert (
        client.put(
            ENROLL + str(second) + "/result",
            json={"expected_revision": 2, "status": "passed", "grade": "B"},
        ).status_code
        == 404
    )
    login(client, 2)
    assert client.get(GPA).status_code == 403


def test_hurdle_correction_revisions_and_widget(client, setup, db):
    profile, courses, rules = setup
    term = client.patch(ME, json=profile).json()["current_term_id"]
    key = enroll(client, courses[0], term)
    path = ENROLL + str(key)

    def marks(final, rev):
        return client.put(
            path + "/marks",
            json={
                **SHEET,
                "expected_revision": rev,
                "components": [WORK, {**FINAL, "earned": final, "state": "graded"}],
            },
        )

    assert marks(23, 1).status_code == 200
    assert client.get(GPA).json()["attempts"][0]["reason"] == "pending"
    result(client, key, "D", 2)
    row = client.get(GPA).json()["attempts"][0]
    score = row["calculated"]
    assert (score["actualPoints"], score["actualBand"], score["finalMinimum"]) == ("53", "D", "24")
    assert not score["passed"] and row["reason"] == "hurdle" and not row["included"]

    def treatment(**fields):
        return Rules.model_validate({**rules, "transcript": {**rules["transcript"], **fields}})

    assert reconcile(treatment(compensation=None), score, "passed", "D") == (
        "unknown_compensation",
        None,
    )
    assert reconcile(treatment(compensation="official"), score, "passed", "D") == (
        "compensated",
        Decimal(1),
    )
    assert reconcile(treatment(failure="exclude"), score, "failed", "F") == ("failed", None)
    assert reconcile(treatment(failure=None), score, "failed", "F") == ("missing_rule", None)
    result(client, key, "F", 3, "failed")

    def widget():
        return client.get(ME + "/dashboard").json()["gpa"]

    assert widget()["gpa"] == "0.00" and widget()["earned_detailed"] == "0"
    assert marks(24, 3).status_code == 409
    assert marks(24, 4).status_code == 200
    assert widget()["issues"] == ["grade_conflict"] and widget()["gpa"] is None
    result(client, key, "D", 5)
    assert widget()["gpa"] == "1.00" and widget()["goal"] == "3.7"
    assert widget() == client.get(GPA).json()["summary"]
    log = client.get(path + "/revisions").json()
    assert not log["legacy_unavailable"] and len(log["history"]) == 5
    edit = log["history"][1]
    assert edit["replaced_at"] and edit["revision"] == 4 and edit["change"] == "marks"
    assert edit["previous"]["components"][1]["earned"] == "23"
    assert edit["previous"]["grade"] == "F" and edit["previous"]["policy"]["rules"] == rules
    assert log["history"][2]["previous"]["grade"] == "D"
    latest = client.get(path + "/marks").json()
    scenario(client, attempts=[{"enrollment_id": key, "grade": "A", "status": "passed"}])
    assert client.get(path + "/marks").json() == latest
    db.get(Enrollment, key).legacy_history = True
    db.commit()
    assert client.get(path + "/revisions").json()["legacy_unavailable"]


@pytest.mark.parametrize(
    "repeat,gpa,credits", [("latest", "2.00", "3"), ("highest", "4.00", "3"), ("all", "3.00", "6")]
)
def test_backfill_transfer_and_preview(client, setup, repeat, gpa, credits):
    profile, courses, rules = setup
    private = {
        **rules,
        "repeat": repeat,
        "transcript": {**rules["transcript"], "provenance": "personal"},
    }
    current = {**TERM, "academic_year": 2032, "personal_rules": private}
    term = client.patch(
        ME, json={**current, "expected_revision": 0, "other_department": "CS", "year": 2}
    ).json()["current_term_id"]
    newer = enroll(client, courses[0], term)
    result(client, newer, "C")
    old = client.post(
        ME + "/terms",
        json={**current, "season": "spring", "personal_rules": {**private, "rounding": "half_up"}},
    ).json()["id"]
    prior = enroll(client, courses[0], old)
    result(client, prior, "A")
    report = client.get(GPA).json()
    assert report["summary"]["gpa"] == gpa and report["summary"]["credits"] == credits
    assert report["summary"]["earned_detailed"] == "3"
    assert [r["id"] for r in report["attempts"]] == [newer, prior]
    preview = scenario(client, policy_preview={"enrollment_id": prior, "term_id": term})
    assert preview["attempts"][1]["version"] == 1 and report["attempts"][1]["version"] == 2
    assert client.get(GPA).json() == report
    next_term = client.patch(
        ME, json={**profile, "academic_year": 2033, "expected_revision": 1}
    ).json()["current_term_id"]
    third = enroll(client, courses[0], next_term)
    result(client, third, "B")
    after = client.get(GPA).json()
    assert after["attempts"][1:] == report["attempts"]
    assert after["summary"]["origins"] == ["demo", "personal"]
    assert after["summary"]["credits"] == str(int(credits) + 3)
    later = client.patch(
        ME,
        json={
            **TERM,
            "academic_year": 2034,
            "year": 4,
            "expected_revision": 2,
            "other_department": "CS",
        },
    )
    assert later.status_code == 200
    assert client.get(GPA).json()["summary"]["issues"] == ["incompatible_scale"]


def test_dated_balance_no_overlap_and_guidance(client, setup):
    profile, courses, _ = setup
    dates = {"starts_on": "2033-06-01", "ends_on": "2033-08-31"}
    data = {**profile, **dates, "opening_credits": "10", "opening_gpa": "3.14"}
    assert client.patch(ME, json={**data, "opening_cutoff": "2033-06-01"}).status_code == 409
    term = client.patch(ME, json={**data, "opening_cutoff": "2033-05-31"}).json()["current_term_id"]
    history = client.get(GPA).json()
    assert history["opening"]["cutoff"] == "2033-05-31"
    assert history["summary"]["estimated"] and history["summary"]["gpa"] == "3.14"
    assert client.post(ME + "/terms", json=TERM).status_code == 409
    assert client.post(ME + "/terms", json={**TERM, "academic_year": 2033}).status_code == 409
    assert (
        client.post(
            ME + "/terms",
            json={
                **TERM,
                "academic_year": 2033,
                "starts_on": "2033-08-31",
                "ends_on": "2033-11-30",
            },
        ).status_code
        == 409
    )
    plan = history["guidance"]
    assert plan["required"] == ["CS301"] and plan["elective_room"] == "15"
    assert plan["blocked"] == [{"course": "CS302", "needs": ["CS301"]}]
    key = enroll(client, courses[0], term)
    result(client, key, None, status="withdrawn")
    assert client.get(GPA).json()["summary"] == history["summary"]
    result(client, key, "A", 2)
    next_term = client.patch(
        ME,
        json={
            **profile,
            "academic_year": 2033,
            "season": "fall",
            "expected_revision": 1,
            "starts_on": "2033-09-01",
            "ends_on": "2033-12-31",
        },
    )
    assert next_term.status_code == 200
    updated = client.get(GPA).json()["guidance"]
    assert updated["required"] == updated["blocked"] == [] and updated["elective_room"] == "18"


@pytest.mark.parametrize(
    "points,gpa,issues", [(None, None, ["missing_opening"]), ("32.5", "3.25", [])]
)
def test_opening_and_credit_cap(client, setup, points, gpa, issues):
    _, courses, rules = setup
    plan = {**rules["transcript"]["plan"], "limit": "4"}
    private = {**rules, "transcript": {"plan": plan}}
    term = client.patch(
        ME,
        json={
            **TERM,
            "personal_rules": private,
            "other_department": "CS",
            "year": 1,
            "expected_revision": 0,
            "opening_credits": "10",
            "opening_points": points,
            "opening_gpa": "3.2" if points else None,
        },
    ).json()["current_term_id"]
    enroll(client, courses[1], term)
    history = client.get(GPA).json()
    assert history["guidance"]["over_limit"] and history["guidance"]["elective_room"] == "0"
    assert history["summary"]["gpa"] == gpa and history["summary"]["issues"] == issues
    assert not history["summary"]["estimated"]


def test_precise_goals_and_unknown_policy():
    assert target(*map(Decimal, ("17.999", "5", "4", "3.6", "0")))["state"] == "infeasible"
    assert target(*map(Decimal, ("0", "0", "4", "3.6", "0")))["state"] == "unavailable"
    assert target(*map(Decimal, ("5", "2", "4", "3", "3")))["average"] == "3.3334"
    assert reconcile(Rules.model_validate(RULES), {"status": "empty"}, "incomplete", None) == (
        "missing_rule",
        None,
    )


def test_rounding_boundary_policy_preview_and_personal_provenance(client, setup):
    _, courses, rules = setup
    term = {**TERM, "personal_rules": rules}
    assert client.post(ME + "/terms", json=term).status_code == 422
    private = {**rules, "transcript": {"failure": "zero", "provenance": "personal"}}
    cycle = {"limit": "12", "required": [], "prerequisites": {"1": [2], "2": [1]}}
    invalid = {**private, "transcript": {"plan": cycle}}
    assert client.post(ME + "/terms", json={**TERM, "personal_rules": invalid}).status_code == 422
    old = client.post(
        ME + "/terms",
        json={
            **TERM,
            "season": "fall",
            "personal_rules": private,
        },
    ).json()["id"]
    key = enroll(client, courses[0], old)
    path = ENROLL + str(key)
    assert (
        client.put(
            path + "/marks",
            json={
                **SHEET,
                "components": [
                    WORK,
                    {**FINAL, "earned": "54.5", "step": ".5", "state": "graded"},
                ],
            },
        ).status_code
        == 200
    )
    result(client, key, "A", 2)
    new = client.post(
        ME + "/terms",
        json={
            **TERM,
            "personal_rules": {**private, "rounding": "half_up"},
        },
    ).json()["id"]
    before = client.get(GPA).json()
    assert before["summary"]["issues"] == ["grade_conflict"]
    assert before["attempts"][0]["calculated"]["actualBand"] == "B"
    after = scenario(client, policy_preview={"enrollment_id": key, "term_id": new})
    assert after["summary"]["gpa"] == "4.00"
    assert after["attempts"][0]["calculated"]["actualPoints"] == "85"
    assert client.get(GPA).json() == before
    assert client.get(path + "/revisions").json()["revision"] == 3
