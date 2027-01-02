"""Private academic records. All projections use the same immutable policy snapshots."""

from collections import defaultdict
from decimal import Decimal

from fastapi import APIRouter, HTTPException
from pydantic import ValidationError
from sqlalchemy import select

from api.academic_inputs import Rules
from api.academics import Student, period, profile_for
from api.auth import Db
from api.db import (
    Course,
    Enrollment,
    MarkComponent,
    PolicyVersion,
    StudentProfile,
    Term,
    University,
)
from api.final_score import SavedComponent, final_score, number
from api.gpa import (
    ZERO,
    Correction,
    Hypothesis,
    Outcome,
    Scenario,
    reconcile,
    select_attempts,
    totals,
)
from api.marks import archive, attempt

router = APIRouter(prefix="/me")


def validate_grade(outcome: Outcome, snapshot: dict) -> None:
    rules = read_rules(snapshot.get("rules", {}))
    if outcome.grade and (not rules or not any(b.label == outcome.grade for b in rules.bands)):
        raise HTTPException(422, "unknown_band")


@router.put("/enrollments/{enrollment_id}/result")
def record_result(db: Db, user: Student, enrollment_id: int, body: Correction):
    row = attempt(db, user.id, enrollment_id, body.expected_revision, write=True)
    validate_grade(body, row.policy_snapshot)
    archive(db, row, "result")
    row.official_status = body.status
    row.official_grade = body.grade
    row.revision += 1
    db.flush()
    result = {"revision": row.revision, "status": row.official_status, "grade": row.official_grade}
    db.commit()
    return result


def source(term: Term, rules: Rules | None) -> dict:
    extra = rules.transcript if rules else None
    if term.university_id is None:
        origin = "personal"
    elif extra and extra.source and extra.provenance in ("demo", "verified"):
        origin = extra.provenance
    else:
        origin = "unknown"
    return {"origin": origin, "source": extra.source if extra else None}


def read_rules(raw: dict) -> Rules | None:
    try:
        return Rules.model_validate(raw)
    except ValidationError:
        return None


def describe(
    row: Enrollment,
    term: Term,
    university: str | None,
    parts: list[SavedComponent],
    hypothesis: Hypothesis | None,
    alternative: PolicyVersion | None,
) -> dict:
    policy: dict = (
        row.policy_snapshot
        if not alternative
        else {
            "rules": alternative.rules,
            "version": alternative.version,
        }
    )
    rules = read_rules(policy["rules"])
    calculated = final_score(parts, policy)
    status = row.official_status or "pending"
    grade = row.official_grade
    retake = bool(hypothesis and hypothesis.retake)
    if hypothesis:
        validate_grade(hypothesis, policy)
        status, grade = hypothesis.status, hypothesis.grade
    if row.kind != "official":
        reason, points = "self_study", None
    elif rules is None:
        reason, points = "missing_rule", None
    else:
        reason, points = reconcile(
            rules, {"status": "empty"} if hypothesis else calculated, status, grade
        )
    return {
        "id": row.id,
        "revision": row.revision,
        "course_id": row.course_id,
        "code": row.code,
        "title": row.title,
        "term_id": term.id,
        "university_id": term.university_id,
        "university": university,
        "year": term.academic_year,
        "season": term.season,
        "starts_on": term.starts_on if not retake else None,
        "ends_on": term.ends_on if not retake else None,
        "period": (10000, 0) if retake else period(term),
        "policy_id": alternative.id if alternative else row.policy_id,
        "version": policy["version"],
        **source(term, rules),
        "bands": [b.label for b in rules.bands] if rules else [],
        "scale": number(rules.scale) if rules else None,
        "repeat": rules.repeat if rules else None,
        "calculated": calculated if not retake else {"status": "empty"},
        "status": status,
        "grade": grade,
        "reason": reason,
        "credits": number(row.credits),
        "points": number(points) if points is not None else None,
        "preview": bool(hypothesis or alternative),
        "retake": bool(retake),
    }


def guidance(db: Db, term: Term, rules: Rules | None, rows: list[dict]) -> dict | None:
    if (
        not rules
        or not rules.transcript
        or not rules.transcript.plan
        or source(term, rules)["origin"] == "unknown"
    ):
        return None
    plan = rules.transcript.plan
    prior = [
        r.copy()
        for r in rows
        if r["period"] < period(term) and r["university_id"] == term.university_id
    ]
    select_attempts(prior, rules.scale)
    passed = {r["course_id"] for r in prior if r["included"] and r["status"] == "passed"}
    registered = {
        r["course_id"]: Decimal(r["credits"])
        for r in rows
        if r["term_id"] == term.id
        and not r["retake"]
        and r["reason"] != "self_study"
        and r["status"] != "withdrawn"
    }
    missing = set(plan.required) - passed - registered.keys()
    needed = {course: set(needs) - passed for course, needs in plan.prerequisites.items()}
    ids = set(plan.required) | set(needed) | {c for needs in needed.values() for c in needs}
    courses = {c.id: c for c in db.scalars(select(Course).where(Course.id.in_(ids)))}
    if any(key not in courses or courses[key].archived for key in ids):
        return None
    used = sum(registered.values(), ZERO)
    reserved = sum((courses[key].credits for key in missing), ZERO)
    free = plan.limit - used - reserved
    return {
        "policy_id": term.policy_id,
        **source(term, rules),
        "limit": number(plan.limit),
        "registered": number(used),
        "reserved": number(reserved),
        "over_limit": free < 0,
        "elective_room": number(max(ZERO, free)),
        "required": [courses[k].code for k in sorted(missing)],
        "blocked": [
            {"course": courses[k].code, "needs": [courses[n].code for n in sorted(needs)]}
            for k, needs in needed.items()
            if needs and k not in passed
        ],
    }


def report(db: Db, owner: int, scenario: Scenario | None = None, *, widget: bool = False) -> dict:
    # Term creation and enrollment take the exclusive side of this owner lock.
    db.execute(
        select(StudentProfile.user_id).filter_by(user_id=owner).with_for_update(read=True)
    ).one()
    profile = profile_for(db, owner)
    terms = {
        t.id: (t, p, name)
        for t, p, name in db.execute(
            select(Term, PolicyVersion, University.name)
            .join(PolicyVersion, Term.policy_id == PolicyVersion.id)
            .outerjoin(University, University.id == Term.university_id)
            .where(Term.student_id == owner)
        )
    }
    active = (
        terms[profile.current_term_id]
        if profile
        else (max(terms.values(), key=lambda item: period(item[0])) if terms else None)
    )
    current = read_rules(active[1].rules) if active else None
    opening = None
    if profile and profile.opening_credits:
        first, policy, _ = terms[profile.opening_term_id]
        original = read_rules(policy.rules)
        opening = {
            "year": first.academic_year,
            "season": first.season,
            "cutoff": profile.opening_cutoff,
            "credits": profile.opening_credits,
            "points": profile.opening_points,
            "gpa": profile.opening_gpa,
            "scale": original.scale if original else None,
            "policy_id": first.policy_id,
            **source(first, original),
        }

    enrollments = list(
        db.scalars(
            select(Enrollment)
            .filter_by(student_id=owner)
            .order_by(Enrollment.id)
            .with_for_update(read=True)
        )
    )
    components: dict[int, list[SavedComponent]] = defaultdict(list)
    for part in db.scalars(
        select(MarkComponent)
        .join(Enrollment)
        .where(Enrollment.student_id == owner, Enrollment.kind == "official")
        .order_by(MarkComponent.id)
    ):
        components[part.enrollment_id].append(
            SavedComponent.model_validate(part, from_attributes=True)
        )

    changes = {h.enrollment_id: h for h in scenario.attempts} if scenario else {}
    preview = scenario.policy_preview if scenario else None
    if scenario and (len(changes) != len(scenario.attempts) or (changes and preview)):
        raise HTTPException(422, "invalid_scenario")
    requested = set(changes) | ({preview.enrollment_id} if preview else set())
    if requested - {r.id for r in enrollments if r.kind == "official"}:
        raise HTTPException(404, "unknown_enrollment")
    rows: list[dict] = []
    retakes: set[int] = set()
    for row in enrollments:
        term, _, institution = terms[row.term_id]
        alternative = None
        if preview and row.id == preview.enrollment_id:
            if (
                preview.term_id not in terms
                or terms[preview.term_id][0].university_id != term.university_id
            ):
                raise HTTPException(422, "invalid_policy")
            alternative = terms[preview.term_id][1]
        change = changes.get(row.id)
        if change and change.retake:
            if (
                not active
                or active[0].university_id != term.university_id
                or row.course_id in retakes
            ):
                raise HTTPException(422, "invalid_retake")
            retakes.add(row.course_id)
            rows.append(describe(row, active[0], institution, [], change, active[1]))
            change = None
        rows.append(describe(row, term, institution, components[row.id], change, alternative))
    rows.sort(key=lambda item: item["period"], reverse=True)
    goal = profile.target_gpa if profile else None
    if scenario and scenario.goal is not None:
        goal = scenario.goal
    summary = totals(
        rows,
        opening,
        current.scale if current else None,
        goal,
        scenario.future_credits if scenario else ZERO,
    )
    if active and not current:
        summary["issues"] = sorted(set(summary["issues"]) | {"missing_rule"})
        summary["gpa"] = None
    summary["origins"] = sorted(
        {r["origin"] for r in rows if r["included"]} | ({opening["origin"]} if opening else set())
    )
    if widget:
        reasons = {r["reason"] for r in rows if not r["included"]}
        return {"gpa": summary, "gpa_exclusions": sorted(reasons - set(summary["issues"]))}
    return {
        "summary": summary,
        "attempts": rows,
        "opening": {k: number(v) if isinstance(v, Decimal) else v for k, v in opening.items()}
        if opening
        else None,
        "scenario": scenario is not None,
        "guidance": guidance(db, active[0], current, rows) if active else None,
        "current": {
            **source(active[0], current),
            "version": active[1].version,
            "bands": [b.label for b in current.bands] if current else [],
            "university_id": active[0].university_id,
        }
        if active
        else None,
        "policies": [
            {"term_id": t.id, "university_id": t.university_id, "version": p.version}
            for t, p, _ in terms.values()
        ],
    }


@router.get("/gpa")
def history(db: Db, user: Student):
    return report(db, user.id)


@router.post("/gpa/scenarios")
def what_if(db: Db, user: Student, body: Scenario):
    return report(db, user.id, body)
