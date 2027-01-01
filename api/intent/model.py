"""Fit on development data and serve a numeric, non-executable JSON artifact."""

from importlib.metadata import version
from pathlib import Path
from platform import python_version
from typing import Final, Literal

import numpy as np
from pydantic import BaseModel, ConfigDict, Field, model_validator
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import f1_score
from sklearn.multiclass import OneVsRestClassifier
from sklearn.pipeline import FeatureUnion
from sklearn.preprocessing import MultiLabelBinarizer

from .data import LABELS, Row

CONTRACT: Final = "unihub.intent.v1"
SEED = 601
FEATURES = {"word": (1, 2), "char_wb": (3, 5)}
GRID = [0.50, 0.55, 0.60, 0.65, 0.70, 0.75, 0.80]
VERSIONS = {
    "python": python_version(),
    **{name: version(name) for name in ("scikit-learn", "numpy", "scipy", "pydantic")},
}


class Vocabulary(BaseModel):
    terms: list[str]
    idf: list[float]


class Artifact(BaseModel):
    model_config = ConfigDict(allow_inf_nan=False, extra="forbid")

    contract: Literal["unihub.intent.v1"]
    mode: Literal["smoke", "reviewed"]
    dataset_revision: str = Field(pattern="^[0-9a-f]{64}$")
    model_revision: str
    dependencies: dict[str, str]
    preprocessing: dict[str, tuple[int, int]]
    vocabularies: dict[str, Vocabulary]
    labels: list[str]
    thresholds: dict[str, float]
    weights: list[list[float]]
    intercepts: list[float]
    baseline: str

    @model_validator(mode="after")
    def compatible(self):
        if (
            self.model_revision != f"{CONTRACT}-{self.mode}-{self.dataset_revision[:12]}"
            or self.dependencies != VERSIONS
            or self.preprocessing != FEATURES
            or self.vocabularies.keys() != FEATURES.keys()
        ):
            raise ValueError("Incompatible model revision or preprocessing")
        width = 0
        for vocab in self.vocabularies.values():
            if (
                not vocab.terms
                or len(set(vocab.terms)) != len(vocab.terms)
                or len(vocab.idf) != len(vocab.terms)
                or not all(np.isfinite(x) and x > 0 for x in vocab.idf)
            ):
                raise ValueError("Invalid vocabulary")
            width += len(vocab.terms)
        if (
            len(self.labels) < 2
            or self.labels != [k for k in LABELS if k in self.labels]
            or self.baseline not in LABELS
            or self.thresholds.keys() != set(self.labels)
            or any(v not in GRID for v in self.thresholds.values())
            or len(self.intercepts) != len(self.labels)
            or len(self.weights) != len(self.labels)
            or any(len(w) != width for w in self.weights)
        ):
            raise ValueError("Incompatible labels, thresholds or dimensions")
        return self


def vectorizers(saved: dict[str, Vocabulary] | None = None) -> FeatureUnion:
    parts = []
    for analyzer, span in FEATURES.items():
        vocab = saved[analyzer] if saved else None
        tfidf = TfidfVectorizer(
            analyzer=analyzer, ngram_range=span, vocabulary=vocab.terms if vocab else None
        )
        if vocab:
            tfidf.idf_ = np.asarray(vocab.idf)
        parts.append((analyzer, tfidf))
    return FeatureUnion(parts)


def train(train_rows: list[Row], validation: list[Row], digest: str, *, smoke: bool) -> Artifact:
    for split, rows in (("train", train_rows), ("validation", validation)):
        for row in rows:
            row.check_origin(smoke)
            if row.split != split:
                raise ValueError(f"Unexpected {row.split} example in {split}")
    counts = {k: sum(k in r.intents for r in train_rows) for k in LABELS}
    labels = [k for k, n in counts.items() if 0 < n < len(train_rows)]
    if len(labels) < 2:
        raise ValueError("Need positive and negative training examples for at least two intents")
    encoder = MultiLabelBinarizer(classes=labels)
    targets = encoder.fit_transform([set(r.intents).intersection(labels) for r in train_rows])
    features = vectorizers()
    x = features.fit_transform([r.message for r in train_rows])
    estimator = LogisticRegression(
        class_weight="balanced", solver="liblinear", C=10, max_iter=1000, random_state=SEED
    )
    classifier = OneVsRestClassifier(estimator).fit(x, targets)
    scores = classifier.predict_proba(features.transform([r.message for r in validation]))
    thresholds = {}
    for i, label in enumerate(labels):
        gold = [label in r.intents for r in validation]
        if not any(gold) or all(gold):
            raise ValueError(f"Need positive and negative validation cases for {label}")
        thresholds[label] = max(GRID, key=lambda t: f1_score(gold, scores[:, i] >= t))

    mode: Literal["smoke", "reviewed"] = "smoke" if smoke else "reviewed"
    return Artifact(
        contract=CONTRACT,
        mode=mode,
        dataset_revision=digest,
        model_revision=f"{CONTRACT}-{mode}-{digest[:12]}",
        dependencies=VERSIONS,
        preprocessing=FEATURES,
        vocabularies={
            name: Vocabulary(terms=v.get_feature_names_out().tolist(), idf=v.idf_.tolist())
            for name, v in features.transformer_list
        },
        labels=labels,
        thresholds=thresholds,
        weights=[e.coef_[0].tolist() for e in classifier.estimators_],
        intercepts=[float(e.intercept_[0]) for e in classifier.estimators_],
        baseline=max(counts, key=counts.__getitem__),
    )


class Predictor:
    def __init__(self, artifact: Artifact):
        self.artifact = artifact
        self.features = vectorizers(artifact.vocabularies)
        self.weights = np.asarray(artifact.weights).T

    def predict(self, message: str, *, ambiguous_course: bool = False) -> dict:
        a = self.artifact
        x = self.features.transform([message])
        logits = (x @ self.weights)[0] + a.intercepts
        scores = dict(zip(a.labels, (1 / (1 + np.exp(-np.clip(logits, -700, 700)))).tolist()))
        selected = [k for k, value in scores.items() if value >= a.thresholds[k]]
        reason = None
        if ambiguous_course:
            reason = "ambiguous_course"
        elif not x.nnz or not selected:
            reason = "low_confidence"
        elif "out_of_scope" in selected and len(selected) > 1:
            reason = "conflicting_intents"
        return {
            "contract": CONTRACT,
            "mode": a.mode,
            "model_revision": a.model_revision,
            "status": "clarify" if reason else "predicted",
            "reason": reason,
            "intents": [] if reason else selected,
            "scores": scores,
            "can_write": False,
        }


def predict(
    path: Path, message: str, *, ambiguous_course: bool = False, allow_smoke: bool = False
) -> dict:
    try:
        artifact = Artifact.model_validate_json(path.read_bytes(), strict=True)
        if artifact.mode == "smoke" and not allow_smoke:
            raise ValueError("Smoke disabled")
        return Predictor(artifact).predict(message, ambiguous_course=ambiguous_course)
    except (OSError, ValueError, TypeError, OverflowError) as exc:
        return {
            "contract": CONTRACT,
            "mode": None,
            "model_revision": None,
            "status": "unavailable",
            "reason": "missing" if isinstance(exc, FileNotFoundError) else "incompatible",
            "intents": [],
            "scores": {},
            "can_write": False,
        }
