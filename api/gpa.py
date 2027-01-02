"""Decimal transcript reconciliation shared by live history and read-only scenarios."""

from collections import defaultdict
from decimal import ROUND_CEILING, ROUND_HALF_UP, Decimal
from typing import Literal, Self

from pydantic import Field, model_validator

from api.academic_inputs import Gpa, Id, Input, Revision, Rules
from api.final_score import number

ZERO = Decimal(0)


class Outcome(Input):
    status: Literal["passed", "failed", "pending", "withdrawn", "incomplete"]
    grade: str | None = Field(default=None, min_length=1, max_length=16)

    @model_validator(mode="after")
    def check_grade(self) -> Self:
        if self.status == "passed" and not self.grade:
            raise ValueError("grade_required")
        if self.grade and self.status not in ("passed", "failed"):
            raise ValueError("unexpected_grade")
        return self


class Correction(Outcome, Revision):
    pass


class Hypothesis(Outcome):
    enrollment_id: Id
    retake: bool = False


class PolicyPreview(Input):
    enrollment_id: Id
    term_id: Id


class Scenario(Input):
    goal: Gpa | None = None
    future_credits: Decimal = Field(default=ZERO, ge=0, max_digits=8, decimal_places=2)
    attempts: list[Hypothesis] = Field(default_factory=list, max_length=100)
    policy_preview: PolicyPreview | None = None


def reconcile(
    rules: Rules, calculated: dict, status: str, grade: str | None
) -> tuple[str, Decimal | None]:
    """Resolve status first. A numeric band alone never proves a pass."""
    transcript = rules.transcript
    band = next((b for b in rules.bands if b.label == grade), None)
    if grade and (not band or status == "pending"):
        return "unknown_result", None
    if status == "pending":
        return "pending", None
    if status in ("withdrawn", "incomplete"):
        treatment = getattr(transcript, status, None)
        if not treatment:
            return "missing_rule", None
        return (status, None) if treatment == "exclude" else ("zero", ZERO)
    if calculated["status"] not in ("empty", "complete"):
        return "unresolved_marks", None
    if status == "passed" and (not band or band.minimum < rules.pass_percent):
        return "grade_conflict", None
    if calculated["status"] == "complete":
        if status == "passed" and calculated["actualBand"] != grade:
            return "grade_conflict", None
        if status == "failed" and (
            calculated["passed"]
            or (band and band.minimum >= rules.pass_percent and grade != calculated["actualBand"])
        ):
            return "grade_conflict", None
        if status == "passed" and not calculated["passed"]:
            if not transcript or not transcript.compensation:
                return "unknown_compensation", None
            if transcript.compensation != "official":
                return "hurdle", None
            assert band is not None
            return "compensated", band.points
    elif status == "failed" and band and band.minimum >= rules.pass_percent:
        return "grade_conflict", None
    if status == "failed":
        if not transcript or not transcript.failure:
            return "missing_rule", None
        return ("failed", None) if transcript.failure == "exclude" else ("zero", ZERO)
    assert band is not None
    return "counted", band.points


def select_attempts(rows: list[dict], scale: Decimal | None) -> set[str]:
    issues: set[str] = set()
    groups: dict[tuple, list[dict]] = defaultdict(list)
    for row in rows:
        row["included"] = False
        if row["points"] is None:
            if row["reason"] not in {"pending", "self_study", "withdrawn", "incomplete", "failed"}:
                issues.add(row["reason"])
            continue
        if scale != Decimal(row["scale"]):
            issues.add("incompatible_scale")
            row["reason"] = "incompatible_scale"
            continue
        groups[row["university_id"], row["course_id"]].append(row)

    for group in groups.values():
        group.sort(key=lambda item: item["period"])
        rule = group[-1]["repeat"]
        best = max(group, key=lambda item: (Decimal(item["points"]), item["period"]))
        for row in group:
            row["selection"] = rule
            row["included"] = rule == "all" or row is (best if rule == "highest" else group[-1])
            if not row["included"]:
                row["reason"] = "replaced" if rule == "latest" else "lower"
    return issues


def target(
    points: Decimal, credits: Decimal, scale: Decimal, goal: Decimal, future: Decimal
) -> dict:
    if goal > scale:
        return {"state": "infeasible"}
    if not future:
        if not credits:
            return {"state": "unavailable"}
        return {"state": "met" if points >= goal * credits else "infeasible"}
    needed = goal * (credits + future) - points
    if needed > scale * future:
        return {"state": "infeasible"}
    # Round a minimum upward so the displayed requirement remains sufficient.
    average = (max(needed, ZERO) / future).quantize(Decimal(".0001"), rounding=ROUND_CEILING)
    return {
        "state": "required",
        "average": f"{average:.2f}" if average % Decimal(".01") == 0 else str(average),
    }


def totals(
    rows: list[dict],
    opening: dict | None,
    scale: Decimal | None,
    goal: Decimal | None,
    future: Decimal,
) -> dict:
    issues = select_attempts(rows, scale)
    points = credits = ZERO
    estimated = False
    if opening:
        if opening["scale"] != scale:
            issues.add("incompatible_scale")
        elif opening["points"] is None and opening["gpa"] is None:
            issues.add("missing_opening")
        else:
            credits = opening["credits"]
            estimated = opening["points"] is None
            points = opening["gpa"] * credits if estimated else opening["points"]
    earned: dict[tuple, Decimal] = {}
    for row in rows:
        if row["included"]:
            weight = Decimal(row["credits"])
            credits += weight
            points += weight * Decimal(row["points"])
            if row["status"] == "passed":
                earned[row["university_id"], row["course_id"]] = weight
    required = {"state": "unavailable"}
    if not issues and scale is not None and goal is not None:
        required = target(points, credits, scale, goal, future)
    gpa = None
    if credits and not issues:
        gpa = str((points / credits).quantize(Decimal(".01"), rounding=ROUND_HALF_UP))
    return {
        "credits": number(credits),
        "quality_points": number(points),
        "gpa": gpa,
        "earned_detailed": number(sum(earned.values(), ZERO)),
        "estimated": estimated,
        "issues": sorted(issues),
        "goal": number(goal) if goal is not None else None,
        "scale": number(scale) if scale else None,
        "target": required,
        "count": sum(row["included"] for row in rows),
    }
