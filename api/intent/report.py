"""Paired text-only comparisons. Keep private wording out of error reports."""

from collections.abc import Callable
from statistics import mean
from time import perf_counter_ns

from .data import LABELS, LANGUAGES, Row, inventory
from .model import Artifact, Predictor


def measure(rows: list[Row], classify: Callable[[str], list[str]]) -> dict:
    predictions = []
    cpu_ns = 0
    for row in rows:
        start = perf_counter_ns()
        predicted = classify(row.message)
        cpu_ns += perf_counter_ns() - start
        predictions.append(set(predicted))
    pairs = list(zip(rows, predictions, strict=True))
    errors = [
        {
            "id": r.example_id,
            "family": r.family_id,
            "origin": r.origin,
            "language": r.language,
            "expected": r.intents,
            "predicted": sorted(p),
            "ambiguous": r.ambiguous,
        }
        for r, p in pairs
        if set(r.intents) != p
    ]
    per_label = {}
    supported = []
    for label in LABELS:
        n = sum(label in r.intents for r in rows)
        found = sum(label in p for p in predictions)
        hits = sum(label in r.intents and label in p for r, p in pairs)
        f1 = 2 * hits / (n + found) if n else None
        if f1 is not None:
            supported.append(f1)
        per_label[label] = {
            "support": n,
            "predicted": found,
            "precision": hits / found if found else None,
            "recall": hits / n if n else None,
            "f1": f1,
        }
    compounds = [set(r.intents) == p for r, p in pairs if len(r.intents) > 1]
    return {
        "per_label": per_label,
        "macro_f1_supported": mean(supported),
        "exact_match": 1 - len(errors) / len(rows),
        "compound_exact_match": mean(compounds) if compounds else None,
        "clarification_rate": sum(not p for p in predictions) / len(rows),
        "mean_cpu_ms": cpu_ns / len(rows) / 1e6,
        "by_language": {
            lang: {
                "rows": sum(r.language == lang for r in rows),
                "errors": sum(e["language"] == lang for e in errors),
            }
            for lang in LANGUAGES
        },
        "errors": errors,
    }


def compare(artifact: Artifact, rows: list[Row]) -> dict:
    if (
        artifact.mode != "reviewed"
        or not rows
        or rows[0].split not in ("validation", "test")
        or any(r.split != rows[0].split for r in rows)
    ):
        raise ValueError("Comparison requires a single reviewed validation or test partition")
    for row in rows:
        row.check_origin(smoke=False)
    model = Predictor(artifact)
    counts = inventory(rows)
    return {
        "model_revision": artifact.model_revision,
        "dataset_revision": artifact.dataset_revision,
        "split": rows[0].split,
        "example_ids": [r.example_id for r in rows],
        "counts": counts,
        "missing_labels": [k for k, n in counts["families_by_intent"].items() if not n],
        "single_family_labels": [k for k, n in counts["families_by_intent"].items() if n == 1],
        "untrained_labels": [k for k in LABELS if k not in artifact.labels],
        "most_frequent": measure(rows, lambda _: [artifact.baseline]),
        "logistic": measure(rows, lambda text: model.predict(text)["intents"]),
    }
