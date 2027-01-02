from datetime import date
from decimal import Decimal
from graphlib import CycleError, TopologicalSorter
from typing import Annotated, Literal, Self

from pydantic import BaseModel, ConfigDict, Field, model_validator

Id = Annotated[int, Field(strict=True, ge=1, le=2147483647)]
Credits = Annotated[Decimal, Field(gt=0, max_digits=6, decimal_places=2)]
Gpa = Annotated[Decimal, Field(ge=0, max_digits=8, decimal_places=4)]
Percent = Annotated[Decimal, Field(ge=0, le=100, max_digits=5, decimal_places=2)]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class CourseInput(Input):
    code: str = Field(min_length=1, max_length=24)
    title: str = Field(min_length=1, max_length=160)
    department_id: Id
    credits: Credits


class Revision(Input):
    expected_revision: Id


class CourseEdit(CourseInput, Revision):
    pass


class Band(Input):
    minimum: Percent
    label: str = Field(min_length=1, max_length=16)
    points: Gpa


class StudyPlan(Input):
    limit: Credits
    required: list[Id]
    prerequisites: dict[int, list[Id]]

    @model_validator(mode="after")
    def validate_plan(self) -> Self:
        if len(set(self.required)) != len(self.required):
            raise ValueError("duplicate_requirement")
        for course, needs in self.prerequisites.items():
            if (
                course <= 0
                or course > 2147483647
                or course in needs
                or len(set(needs)) != len(needs)
            ):
                raise ValueError("invalid_prerequisites")
        try:
            TopologicalSorter(self.prerequisites).prepare()
        except CycleError as exc:
            raise ValueError("prerequisite_cycle") from exc
        return self


class Transcript(Input):
    failure: Literal["zero", "exclude"] | None = None
    withdrawn: Literal["zero", "exclude"] | None = None
    incomplete: Literal["zero", "exclude"] | None = None
    compensation: Literal["none", "official"] | None = None
    plan: StudyPlan | None = None
    source: str | None = Field(default=None, min_length=1, max_length=250)
    provenance: Literal["demo", "verified", "personal"] | None = None

    @model_validator(mode="after")
    def validate_source(self) -> Self:
        if self.provenance in ("verified", "demo") and not self.source:
            raise ValueError("source_required")
        return self


class Rules(Input):
    transcript: Transcript | None = None
    scale: Gpa = Field(gt=0)
    pass_percent: Percent = Field(gt=0)
    final_min_percent: Percent
    repeat: Literal["latest", "highest", "all"]
    rounding: Literal["none", "half_up"]
    bands: list[Band] = Field(min_length=2, max_length=40)

    @model_validator(mode="after")
    def validate_bands(self) -> Self:
        self.bands.sort(key=lambda b: b.minimum)
        minima = {b.minimum for b in self.bands}
        if (
            0 not in minima
            or self.pass_percent not in minima
            or len(minima) != len(self.bands)
            or len({b.label.casefold() for b in self.bands}) != len(self.bands)
            or any(b.points > self.scale for b in self.bands)
        ):
            raise ValueError("invalid_bands")
        return self


class TermInput(Input):
    academic_year: int = Field(strict=True, ge=1900, le=9999)
    season: Literal["fall", "spring", "summer"]
    university_id: Id | None
    personal_rules: Rules | None = None
    starts_on: date | None = None
    ends_on: date | None = None

    @model_validator(mode="after")
    def check_source(self) -> Self:
        if (self.university_id is None) != (self.personal_rules is not None):
            raise ValueError("invalid_policy_source")
        if (
            self.personal_rules
            and self.personal_rules.transcript
            and self.personal_rules.transcript.provenance not in (None, "personal")
        ):
            raise ValueError("invalid_policy_source")
        if (self.starts_on is None) != (self.ends_on is None):
            raise ValueError("incomplete_dates")
        if (
            self.starts_on
            and self.ends_on
            and (
                self.starts_on > self.ends_on
                or self.starts_on.year < self.academic_year
                or self.ends_on.year > self.academic_year + 1
            )
        ):
            raise ValueError("invalid_dates")
        return self


class ProfileInput(TermInput):
    expected_revision: int = Field(strict=True, ge=0)
    department_id: Id | None = None
    other_department: str | None = Field(default=None, min_length=1, max_length=100)
    year: int = Field(strict=True, ge=1, le=99)
    target_gpa: Gpa | None = None
    opening_cutoff: date | None = None
    opening_credits: Decimal = Field(default=Decimal(0), ge=0, max_digits=8, decimal_places=2)
    opening_gpa: Gpa | None = None
    opening_points: Decimal | None = Field(default=None, ge=0, max_digits=16, decimal_places=6)


class EnrollmentInput(Input):
    term_id: Id
    course_id: Id
    course_revision: Id
    kind: Literal["official", "self_study"]
    requirement: Literal["mandatory", "elective"]
    credits: Decimal = Field(ge=0, max_digits=6, decimal_places=2)
