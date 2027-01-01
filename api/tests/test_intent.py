"""Offline tests only. No fixtures in this file constitute evaluation evidence."""

import argparse
import json
import os
import subprocess
import sys
from pathlib import Path

import pytest
from sklearn.multiclass import OneVsRestClassifier

from api.intent.__main__ import run
from api.intent.data import LABELS, QUEUE, REVIEWED, read_rows
from api.intent.model import Predictor, predict, train
from api.intent.report import compare


@pytest.fixture(scope="module")
def dataset():
    return read_rows(QUEUE, smoke=True)


@pytest.fixture(scope="module")
def artifact(dataset):
    rows, removed, digest = dataset
    assert not removed
    return train(
        [r for r in rows if r.split == "train"],
        [r for r in rows if r.split == "validation"],
        digest,
        smoke=True,
    )


@pytest.mark.parametrize(
    ("old", "new", "error"),
    [
        ("s02,", "s01,", "Duplicate ID"),
        (",grade,", ",,", "labels"),
        (",grade,", ",unknown,", "labels"),
        (",grade,", ",grade|out_of_scope,", "labels"),
        ("s02,g1,train", "s02,g1,test", "crosses splits"),
        ("s02,g1,train", "s02,g1,validation", "crosses splits"),
    ],
)
def test_bad_queue(tmp_path, old, new, error):
    path = tmp_path / "bad.csv"
    path.write_text(QUEUE.read_text(encoding="utf-8").replace(old, new, 1), encoding="utf-8")
    with pytest.raises(ValueError, match=error):
        read_rows(path, smoke=True)


def test_deduplication_and_conflicts(tmp_path, dataset):
    source = QUEUE.read_text(encoding="utf-8")
    path = tmp_path / "queue.csv"
    duplicate = source.splitlines()[1].replace("s01,", "dup,").replace("Calculate", "CALCULATE  ")
    path.write_text(source + duplicate, encoding="utf-8")
    rows, removed, _ = read_rows(path, smoke=True)
    assert rows == dataset[0] and removed == ["dup"]
    path.write_text(source + duplicate.replace("g1,train", "new,test"), encoding="utf-8")
    with pytest.raises(ValueError, match="conflicting duplicate"):
        read_rows(path, smoke=True)


def test_exclude_smoke_from_evidence(dataset, artifact):
    with pytest.raises(ValueError, match="review and permission"):
        read_rows(QUEUE, smoke=False)
    with pytest.raises(ValueError, match="reviewed"):
        compare(artifact, [r for r in dataset[0] if r.split == "test"])
    with pytest.raises(ValueError, match="review and permission"):
        train(dataset[0], [], dataset[2], smoke=False)


def test_training_partition_only(dataset, artifact):
    rows, _, digest = dataset
    training = [r for r in rows if r.split == "train"]
    validation = [r for r in rows if r.split == "validation"]
    assert artifact.labels == list(LABELS)
    assert artifact.baseline == "grade"
    assert "recursion" not in artifact.vocabularies["word"].terms
    assert "collisions" not in artifact.vocabularies["word"].terms
    assert "pizza" in artifact.vocabularies["word"].terms
    assert train(training, validation, digest, smoke=True) == artifact
    with pytest.raises(ValueError, match="validation cases for quiz"):
        train(training, [r for r in validation if "quiz" not in r.intents], digest, smoke=True)
    with pytest.raises(ValueError, match="Unexpected test"):
        train(training + [rows[-1]], validation, digest, smoke=True)


def test_export_matches_sklearn_validation_scores(dataset, monkeypatch):
    rows, _, digest = dataset
    validation = [r for r in rows if r.split == "validation"]
    original = OneVsRestClassifier.predict_proba
    scores = []

    def capture(self, x):
        probabilities = original(self, x)
        scores.extend(probabilities.tolist())
        return probabilities

    monkeypatch.setattr(OneVsRestClassifier, "predict_proba", capture)
    model = train([r for r in rows if r.split == "train"], validation, digest, smoke=True)
    predictor = Predictor(model)
    for row, expected in zip(validation, scores, strict=True):
        assert list(predictor.predict(row.message)["scores"].values()) == pytest.approx(expected)


def test_smoke_manifest_and_no_test_report(tmp_path, monkeypatch, dataset):
    monkeypatch.setenv("UNIHUB_MODEL_ROOT", str(tmp_path))
    result = run(argparse.Namespace(command="train", smoke=True))
    assert result["held_out"]["intents"] == ["explain"]
    assert result["uncertain"]["status"] == "clarify"
    path = Path(result["manifest"])
    manifest = json.loads(path.read_bytes())
    assert manifest["reviewed"]["rows"] == 0 and manifest["commands"]["evaluate"] is None
    assert manifest["splits"]["train"]["groups"]["g1"] == ["s01", "s02"]
    assert manifest["dataset_revision"] == dataset[2]
    assert not (path.parent / "test.json").exists()


def test_reload_clean_process(tmp_path, dataset, artifact):
    path = tmp_path / "models/intent/smoke/model.json"
    path.parent.mkdir(parents=True)
    path.write_text(artifact.model_dump_json(), encoding="utf-8")
    row = next(r for r in dataset[0] if r.example_id == "s52")
    assert row.split == "test"
    expected = Predictor(artifact).predict(row.message)
    assert expected["intents"] == ["grade", "plan"] and not expected["can_write"]
    raw = subprocess.check_output(
        [sys.executable, "-m", "api.intent", "predict", "--smoke", row.message],
        cwd=tmp_path,
        env={**os.environ, "PYTHONPATH": str(Path.cwd()), "UNIHUB_MODEL_ROOT": "models"},
    )
    assert json.loads(raw) == expected
    assert predict(path, row.message)["status"] == "unavailable"


def test_clarify_and_unavailable(tmp_path, artifact):
    path = tmp_path / "model.json"
    assert predict(path, "?")["reason"] == "missing"
    for invalid in (
        b"{",
        artifact.model_copy(update={"contract": "v0"}).model_dump_json().encode(),
        artifact.model_copy(update={"weights": []}).model_dump_json().encode(),
    ):
        path.write_bytes(invalid)
        response = predict(path, "Explain hash collisions", allow_smoke=True)
        assert response["status"] == "unavailable" and response["reason"] == "incompatible"
        assert response["scores"] == {} and not response["can_write"]
    model = Predictor(artifact)
    for text in ("Can you book me a flight to Lima?", "Could you help with that one?", "???"):
        response = model.predict(text)
        assert response["status"] == "clarify" and response["reason"] == "low_confidence"
        assert response["scores"] and response["intents"] == [] and not response["can_write"]
    assert model.predict("Explain binary search")["intents"] == ["explain"]
    ambiguous = model.predict("Explain binary search", ambiguous_course=True)
    assert ambiguous["reason"] == "ambiguous_course" and not ambiguous["intents"]


def test_report_math_on_disposable_stub(tmp_path, monkeypatch):
    # Mock review fields solely to exercise the reviewed path in an isolated directory.
    header = QUEUE.read_text(encoding="utf-8").splitlines()[0]
    monkeypatch.chdir(tmp_path)
    monkeypatch.setenv("UNIHUB_MODEL_ROOT", "models")
    folder = Path("models/intent/reviewed")
    source = REVIEWED
    source.parent.mkdir(parents=True)
    stub = (
        header
        + """
a,a,train,en,grade,no,independent,approved,stub,calculate mark
b,b,train,en,plan,no,independent,approved,stub,plan time
c,c,validation,en,grade,no,independent,approved,stub,calculate target
d,d,validation,en,plan,no,independent,approved,stub,plan tomorrow
e,e,test,en,grade|plan,no,independent,approved,stub,calculate target and plan
f,f,test,ar-EG,plan,yes,independent,approved,stub,نظملي اليوم ده
"""
    )
    source.write_text(stub.split("c,c,validation")[0], encoding="utf-8")
    audit = run(argparse.Namespace(command="audit", smoke=False))
    assert audit["reviewed"]["families_by_intent_language"]["grade"]["en"] == 1
    assert audit["by_split"]["test"]["families"] == 0
    for invalid in (stub.replace("approved", "pending", 1), stub.replace(",stub,", ",,", 1)):
        source.write_text(invalid, encoding="utf-8")
        with pytest.raises(ValueError, match="review and permission"):
            run(argparse.Namespace(command="train", smoke=False))
    source.write_text(stub, encoding="utf-8")
    run(argparse.Namespace(command="train", smoke=False))
    assert (folder / "validation.json").is_file() and not (folder / "test.json").exists()
    run(argparse.Namespace(command="evaluate", smoke=False))
    report = json.loads((folder / "test.json").read_bytes())
    assert report["example_ids"] == ["e", "f"]
    assert "explain" in report["missing_labels"] and "grade" in report["single_family_labels"]
    baseline = report["most_frequent"]
    assert baseline["per_label"]["grade"]["precision"] == 0.5
    assert baseline["per_label"]["grade"]["recall"] == 1
    assert baseline["macro_f1_supported"] == pytest.approx(1 / 3)
    assert baseline["compound_exact_match"] == 0
    assert baseline["by_language"]["ar-EG"]["errors"] == 1
    assert baseline["errors"][0]["family"] == "e"
    assert report["logistic"]["clarification_rate"] >= 0.5
    for name in ("most_frequent", "logistic"):
        assert report[name]["mean_cpu_ms"] >= 0
        assert report[name]["per_label"]["plan"]["support"] == 2
    source.write_text(stub.replace("tomorrow", "tonight"), encoding="utf-8")
    with pytest.raises(ValueError, match="changed since training"):
        run(argparse.Namespace(command="evaluate", smoke=False))
