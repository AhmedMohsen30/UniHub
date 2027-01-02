"""Additive marks and read-only final-score previews for a saved attempt."""

from decimal import ROUND_HALF_UP, Decimal
from typing import Annotated, Literal, Self

from pydantic import Field, StrictBool, ValidationError, field_serializer, model_validator

from api.academic_inputs import Id, Input, Percent, Revision, Rules

Mark = Annotated[Decimal, Field(ge=0, max_digits=12, decimal_places=4)]


class Component(Input):
    name: str = Field(min_length=1, max_length=100, pattern=r"^[^\x00]+$")
    maximum: Mark = Field(gt=0)
    earned: Mark | None = None
    state: Literal["graded", "pending", "exempt"]
    step: Mark = Field(gt=0)
    minimum: Mark = Decimal(0)
    is_final: StrictBool

    @model_validator(mode="after")
    def validate_marks(self) -> Self:
        if self.maximum % self.step or self.minimum > self.maximum:
            raise ValueError("invalid_limits")
        if (self.state == "graded") != (self.earned is not None):
            raise ValueError("invalid_state")
        if self.earned is not None and (self.earned > self.maximum or self.earned % self.step):
            raise ValueError("invalid_earned")
        return self


class SavedComponent(Component):
    id: Id

    @field_serializer("maximum", "earned", "step", "minimum", when_used="json")
    def serialize_marks(self, value: Decimal | None) -> str | None:
        return number(value) if value is not None else None


class Distribution(Revision):
    total: Mark = Field(gt=0)
    components: list[Component] = Field(min_length=1, max_length=100)

    @model_validator(mode="after")
    def validate_distribution(self) -> Self:
        if sum(c.is_final for c in self.components) != 1:
            raise ValueError("one_final_required")
        if sum(c.maximum for c in self.components) != self.total:
            raise ValueError("invalid_total")
        return self


class Percentage(Input):
    kind: Literal["percent"]
    value: Percent
    revision: Id


class GradeBand(Input):
    kind: Literal["band"]
    value: str = Field(min_length=1, max_length=16)
    revision: Id


class JustPass(Input):
    kind: Literal["just_pass"]
    revision: Id


Target = Annotated[Percentage | GradeBand | JustPass, Field(discriminator="kind")]


def number(value: Decimal) -> str:
    return format(value.normalize(), "f") if value else "0"


def graded_points(raw: Decimal, rules: Rules) -> Decimal:
    if rules.rounding == "half_up":
        return raw.quantize(Decimal(1), rounding=ROUND_HALF_UP)
    return raw


def first_mark(
    earned: Decimal, threshold: Decimal, minimum: Decimal, step: Decimal, rules: Rules
) -> Decimal:
    # Search integer multiples, including marks beyond the exam maximum so the
    # student sees the true shortfall. One extra point covers whole-point rounding.
    low, high = 0, int(max(threshold + 1, minimum) // step) + 1
    while low < high:
        mid = (low + high) // 2
        mark = step * mid
        if mark >= minimum and graded_points(earned + mark, rules) >= threshold:
            high = mid
        else:
            low = mid + 1
    return step * low


def final_score(
    components: list[SavedComponent], snapshot: dict, target: Target | None = None
) -> dict:
    """Use only validated components and the enrollment policy, never a live catalog."""
    try:
        rules = Rules.model_validate(snapshot.get("rules"))
    except ValidationError:
        return {"status": "unsupported"}

    bands = [b.label for b in rules.bands if b.minimum >= rules.pass_percent]
    band = None
    if isinstance(target, GradeBand):
        band = next((b for b in rules.bands if b.label == target.value), None)
        if band is None:
            raise ValueError("unknown_band")
    if not components:
        return {"status": "empty", "bands": bands}

    finals = [c for c in components if c.is_final]
    if len(finals) != 1:
        return {"status": "unsupported"}
    final = finals[0]
    work = [c for c in components if not c.is_final]
    earned = sum((c.earned for c in work if c.earned is not None), Decimal(0))
    total = sum((c.maximum for c in work), final.maximum)
    passing = total * rules.pass_percent / 100
    minimum = max(final.minimum, final.maximum * rules.final_min_percent / 100)
    missing = [c.id for c in work if c.state == "pending"]
    exempt = [c.id for c in components if c.state == "exempt"]
    hurdles = [
        {"id": c.id, "shortfall": number(c.minimum - c.earned)}
        for c in work
        if c.earned is not None and c.earned < c.minimum
    ]
    result: dict = {
        "earned": number(earned),
        "total": number(total),
        "courseworkMax": number(total - final.maximum),
        "passPoints": number(passing),
        "finalMinimum": number(minimum),
        "finalMax": number(final.maximum),
        "step": number(final.step),
        "rounding": rules.rounding,
        "policyVersion": snapshot["version"],
        "bands": bands,
        "missing": missing,
        "exempt": exempt,
        "hurdles": hurdles,
    }
    threshold = passing
    if target is not None:
        percent = rules.pass_percent
        if isinstance(target, Percentage):
            percent = target.value
        elif band is not None:
            percent = band.minimum
        threshold = max(passing, total * percent / 100)
        result["targetPoints"] = number(threshold)
        result["passFloorApplied"] = percent < rules.pass_percent

    if exempt:
        return dict(result, status="exempt")
    if missing:
        return dict(result, status="pending")
    if final.earned is not None:
        points = graded_points(earned + final.earned, rules)
        actual = next(b for b in reversed(rules.bands) if points >= total * b.minimum / 100)
        eligible = not hurdles and final.earned >= minimum
        if target is not None:
            result["targetMet"] = eligible and points >= threshold
        return dict(
            result,
            status="complete",
            actualPoints=number(points),
            actualBand=actual.label,
            passed=eligible and points >= passing,
            finalShortfall=number(max(Decimal(0), minimum - final.earned)),
        )
    if hurdles:
        return dict(result, status="impossible", reason="hurdle")
    if target is None:
        return dict(result, status="ready")
    required = first_mark(earned, threshold, minimum, final.step, rules)
    result["requiredFinal"] = number(required)
    result["gap"] = number(threshold - earned)
    # Would the previous increment have satisfied the total, but failed the exam minimum?
    previous = required - final.step
    result["minimumBinding"] = (
        0 <= previous < minimum and graded_points(earned + previous, rules) >= threshold
    )
    if required > final.maximum:
        return dict(
            result,
            status="impossible",
            reason="maximum",
            shortfall=number(required - final.maximum),
        )
    return dict(result, status="attainable")
