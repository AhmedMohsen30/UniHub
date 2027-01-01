"""Run with uv run --locked python -m api.intent from the repository root."""

import argparse
import json
import os
from pathlib import Path

from dotenv import dotenv_values

from .data import LABELS, QUEUE, REVIEWED, SPLITS, Row, inventory, read_rows
from .model import GRID, SEED, Artifact, predict, train
from .report import compare


def manifest(
    model: Artifact, rows: list[Row], removed: list[str], source: Path, folder: Path
) -> dict:
    smoke = model.mode == "smoke"
    flag = " --smoke" if smoke else ""
    cli = "uv run --locked python -m api.intent "
    reviewed = inventory([] if smoke else rows)
    return {
        **model.model_dump(mode="json", exclude={"weights", "intercepts", "vocabularies"}),
        "dataset": source.as_posix(),
        "removed_duplicate_ids": removed,
        "seed": SEED,
        "label_definitions": LABELS,
        "estimator": "OneVsRestClassifier(LogisticRegression(C=10, class_weight=balanced, solver=liblinear, max_iter=1000))",
        "features": "FeatureUnion of lowercase L2 TF-IDF blocks, smooth IDF, train only",
        "threshold_selection": {"grid": GRID, "rule": "max validation F1 per label, lowest tie"},
        "artifact": (folder / "model.json").as_posix(),
        "commands": {
            "install": "uv sync --locked --python 3.11",
            "train": cli + "train" + flag,
            "predict": cli + "predict" + flag + ' "Explain binary search"',
            "evaluate": None if smoke else cli + "evaluate",
        },
        "splits": {
            split: {
                "groups": {
                    family: [r.example_id for r in rows if r.family_id == family]
                    for family in sorted({r.family_id for r in rows if r.split == split})
                },
                "counts": inventory([r for r in rows if r.split == split]),
            }
            for split in SPLITS
        },
        "reviewed": reviewed,
        "missing_reviewed_labels": [k for k, n in reviewed["families_by_intent"].items() if not n],
        "untrained_labels": [k for k in LABELS if k not in model.labels],
    }


def save(path: Path, data: dict) -> None:
    path.write_text(
        json.dumps(data, indent=2, ensure_ascii=False, allow_nan=False) + "\n", encoding="utf-8"
    )


def run(args: argparse.Namespace) -> dict:
    smoke = args.smoke
    settings = ".env.test" if os.getenv("UNIHUB_MODE") == "test" else ".env"
    root = os.getenv("UNIHUB_MODEL_ROOT") or dotenv_values(settings).get("UNIHUB_MODEL_ROOT")
    folder = Path(root or ".local/models") / "intent" / ("smoke" if smoke else "reviewed")
    path = folder / "model.json"
    if args.command == "predict":
        return predict(
            path, args.message, ambiguous_course=args.ambiguous_course, allow_smoke=smoke
        )

    source = QUEUE if smoke else REVIEWED
    rows, removed, digest = read_rows(source, smoke=smoke, collecting=args.command == "audit")
    groups = {key: [r for r in rows if r.split == key] for key in SPLITS}
    if args.command == "audit":
        return {
            "reviewed": inventory(rows),
            "removed_duplicate_ids": removed,
            "by_split": {key: inventory(group) for key, group in groups.items()},
        }
    if args.command == "evaluate":
        model = Artifact.model_validate_json(path.read_bytes(), strict=True)
        if model.dataset_revision != digest:
            raise ValueError("Reviewed dataset changed since training")
        save(folder / "test.json", compare(model, groups["test"]))
        return {"report": str(folder / "test.json"), "model_revision": model.model_revision}

    model = train(groups["train"], groups["validation"], digest, smoke=smoke)
    folder.mkdir(parents=True, exist_ok=True)
    path.write_text(model.model_dump_json(), encoding="utf-8")
    save(folder / "manifest.json", manifest(model, rows, removed, source, folder))
    result = {
        "model_revision": model.model_revision,
        "manifest": str(folder / "manifest.json"),
        "rows": {key: len(group) for key, group in groups.items()},
    }
    if smoke:
        example = groups["test"][0]
        result.update(
            {
                "evidence": "synthetic smoke only",
                "held_out_id": example.example_id,
                "most_frequent": [model.baseline],
                "held_out": predict(path, example.message, allow_smoke=True),
                "uncertain": predict(path, "Could you help with that one?", allow_smoke=True),
            }
        )
    else:
        save(folder / "validation.json", compare(model, groups["validation"]))
        result["review_before_test"] = str(folder / "validation.json")
    return result


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    fit = sub.add_parser("train")
    query = sub.add_parser("predict")
    for command in (fit, query):
        command.add_argument("--smoke", action="store_true", help="use synthetic fixtures only")
    query.add_argument("--ambiguous-course", action="store_true")
    query.add_argument("message")
    sub.add_parser("evaluate").set_defaults(smoke=False)
    sub.add_parser("audit").set_defaults(smoke=False)
    args = parser.parse_args()
    try:
        result = run(args)
    except (ValueError, OSError) as exc:
        parser.error(str(exc))
    print(json.dumps(result, allow_nan=False))


if __name__ == "__main__":
    main()
