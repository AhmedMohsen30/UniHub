"""The CSV is a frozen family allocation, including all translations of each scenario."""

import csv
import hashlib
import io
import re
import unicodedata
from dataclasses import dataclass
from pathlib import Path

LABELS = {
    "grade": "Calculate marks, targets or GPA",
    "explain": "Explain a concept or worked example",
    "search": "Locate study material",
    "plan": "Schedule study within time constraints",
    "quiz": "Request a short practice set",
    "exam": "Request a full or timed simulation",
    "revision": "Review mistakes or prioritize topics",
    "summary": "Condense a lesson or passage",
    "career": "Explore roles, skills or qualifications",
    "out_of_scope": "No supported academic request",
}
LANGUAGES = ("ar", "ar-EG", "en", "franco", "mixed")
SPLITS = ("train", "validation", "test")
QUEUE = Path("examples/p06-queue.csv")
REVIEWED = Path(".local/intent/reviewed.csv")


@dataclass(frozen=True)
class Row:
    example_id: str
    family_id: str
    split: str
    language: str
    intents: tuple[str, ...]
    ambiguous: str
    origin: str
    review: str
    permission_ref: str
    message: str

    def check_origin(self, smoke: bool) -> None:
        if smoke:
            if (self.origin, self.review, self.permission_ref) != ("synthetic", "pending", ""):
                raise ValueError("Smoke requires pending synthetic fixtures")
        elif (
            self.origin != "independent"
            or self.review != "approved"
            or not self.permission_ref.strip()
        ):
            raise ValueError(f"Independent review and permission required for {self.example_id}")


def read_rows(
    path: Path, *, smoke: bool, collecting: bool = False
) -> tuple[list[Row], list[str], str]:
    ids: set[str] = set()
    families: dict[str, str] = {}
    seen: dict[str, Row] = {}
    removed = []
    content = path.read_text(encoding="utf-8-sig")
    with io.StringIO(content, newline="") as source:
        reader = csv.DictReader(source)
        if reader.fieldnames != list(Row.__annotations__):
            raise ValueError("Expected the P06 queue header")
        for item in reader:
            if None in item or None in item.values():
                raise ValueError(f"Invalid CSV width at line {reader.line_num}")
            labels = item.pop("intents").split("|")
            row = Row(**item, intents=tuple(sorted(labels)))
            for key in (row.example_id, row.family_id):
                if not re.fullmatch(r"[a-zA-Z0-9_-]+", key):
                    raise ValueError(f"Invalid ID at line {reader.line_num}")
            if row.example_id in ids:
                raise ValueError(f"Duplicate ID {row.example_id}")
            ids.add(row.example_id)
            if row.split not in SPLITS or row.language not in LANGUAGES:
                raise ValueError(f"Invalid split or language for {row.example_id}")
            if families.setdefault(row.family_id, row.split) != row.split:
                raise ValueError(f"Family crosses splits: {row.family_id}")
            if (
                not set(labels) <= LABELS.keys()
                or len(set(labels)) != len(labels)
                or ("out_of_scope" in labels and len(labels) > 1)
            ):
                raise ValueError(f"Missing or incompatible labels for {row.example_id}")
            if row.ambiguous not in ("yes", "no"):
                raise ValueError(f"Invalid ambiguity for {row.example_id}")
            row.check_origin(smoke)

            # Only normalize the comparison key. Preserve the author's exact text for fitting.
            key = " ".join(unicodedata.normalize("NFKC", row.message).casefold().split())
            if not key:
                raise ValueError(f"Empty request for {row.example_id}")
            if key in seen:
                prev = seen[key]
                if (prev.family_id, prev.intents, prev.language, prev.ambiguous) != (
                    row.family_id,
                    row.intents,
                    row.language,
                    row.ambiguous,
                ):
                    raise ValueError(f"Resolve conflicting duplicate {row.example_id}")
                removed.append(row.example_id)
            else:
                seen[key] = row
    if not collecting and set(families.values()) != set(SPLITS):
        raise ValueError("Need nonempty train, validation and test families")
    return list(seen.values()), removed, hashlib.sha256(content.encode()).hexdigest()


def inventory(rows: list[Row]) -> dict:
    def count(label: str = "", language: str = "") -> int:
        return len(
            {
                r.family_id
                for r in rows
                if (not label or label in r.intents) and (not language or language == r.language)
            }
        )

    return {
        "rows": len(rows),
        "families": count(),
        "compound_rows": sum(len(r.intents) > 1 for r in rows),
        "ambiguous_rows": sum(r.ambiguous == "yes" for r in rows),
        "ambiguous_families": len({r.family_id for r in rows if r.ambiguous == "yes"}),
        "families_by_intent": {label: count(label) for label in LABELS},
        "families_by_language": {lang: count(language=lang) for lang in LANGUAGES},
        "families_by_intent_language": {
            label: {lang: count(label, lang) for lang in LANGUAGES} for label in LABELS
        },
    }
