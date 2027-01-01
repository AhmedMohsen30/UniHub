# Model A · Local intent classifier

**D07 is partial.** The offline training and prediction path works. No independent, permission-reviewed requests are available. All ten intents have zero reviewed families in each of the five language variants. No empirical scores, error examples, clarification rate or evaluation latency are available.

## P07 demonstration

From the repository root in PowerShell, use the P00 uv install. If uv is installed under `.local/tools`, prepend that directory as shown. The demo requires no API, PostgreSQL, external generator or GPU.

```powershell
$env:Path = "$PWD\.local\tools\bin;$env:Path"
uv sync --locked --python 3.11
uv run --locked python -m api.intent train --smoke
uv run --locked python -m api.intent predict --smoke "Explain binary search"
uv run --locked python -m api.intent predict --smoke "احسبلي ال GPA و plan my study sessions"
uv run --locked python -m api.intent predict --smoke "Could you help with that one?"
```

Training prints the synthetic held-out example ID `s42` (family `e5`, “Explain hash collisions”), the most-frequent prediction `grade`, the trained prediction `explain` and an uncertain case. The three separate queries returned `explain`, both `grade` and `plan`, then `clarify`. These demonstrate mechanics only. Use invented prompts at the command line because shells may retain arguments.

The [smoke manifest](../examples/p06-smoke-manifest.json) records the exact run. Compare it with the regenerated `.local/models/intent/smoke/manifest.json` under the same environment. The adjacent `model.json` contains the vocabularies, IDFs, ordered labels, decision thresholds, weights, intercepts, baseline, dependencies and revision. Keep this file private because feature names can contain fragments of training text. `UNIHUB_MODEL_ROOT` in the environment overrides the configured root in `.env` or `.env.test` in test mode. Use an ignored or external path. Each training run replaces its own mode's files.

## Dataset card

The [review queue](../examples/p06-queue.csv) contains original Codex-authored synthetic fixtures, all pending. The team can use them to discuss annotations. Keep them permanently separate from independent examples. The classifier reads only the named CSV. It has no connection to conversations, grades, notes, uploads, community content or UI references.

| Partition | Synthetic rows | Scenario families | Compound rows | Ambiguous rows | Reviewed families |
| --- | ---: | ---: | ---: | ---: | ---: |
| Train | 30 | 27 | 3 | 0 | 0 |
| Validation | 11 | 11 | 1 | 1 | 0 |
| Test | 11 | 11 | 1 | 1 | 0 |
| Total | 52 | 49 | 5 | 2 | 0 |

The small fixture deliberately reserves one validation and one test case per intent plus a compound case in each. It covers Arabic (5 rows), Egyptian Arabic (13), English (22), Franco (6) and mixed (6). The manifest breaks down distinct families by intent and language. A translated family can count in multiple languages. Compound requests count under each applicable intent. Coverage is sparse, especially for Franco and mixed requests. The queue has no reviewed ambiguous or compound cases. **Twenty independently written families per initial intent is a collection target only.**

## Annotation guide

1. Invite independent authors to write fresh requests without seeing model predictions or the synthetic examples. Reserve independent test scenarios before development. Exclude private transcripts, identifiable information, imported chat text, course files and assistant-generated variations. Keep authorship, consent scope and human approval records offline. Check permission for local training or evaluation as applicable. Use an opaque reference to the record. The program checks declarations and cannot verify consent.
2. Copy only the CSV header into ignored `.local/intent/reviewed.csv` (UTF-8). Use unique opaque `example_id` and `family_id` values made from letters, digits, underscores or hyphens. Preserve the original `message`, quoting CSV fields as needed. Use `ar` for standard Arabic, `ar-EG` for Egyptian, `en` for English, `franco` for Latin-script Arabic including numerals and `mixed` for code switching.
3. Enter every requested capability once in `intents`, separated by `|`. Use the [label definitions](../api/intent/data.py). A mark target plus a schedule is `grade|plan`. Finding slides and explaining a concept is `search|explain`. A short practice set is `quiz`, a full simulation is `exam`. Prioritizing mistakes is `revision`, condensing text is `summary`. Skill or job guidance is `career`. Use `out_of_scope` alone when no supported capability applies.
4. Mark `ambiguous=yes` for a recognizable request missing context, such as an unspecified course. Retain the broad label. Otherwise use `no`. Leave wholly undecidable cases in the offline review queue until resolved. A human reviewer checks language, labels, family boundaries and permission. Resolve disagreements before including rows with `origin=independent`, `review=approved` and a nonempty `permission_ref`. Never relabel synthetic rows as independent.
5. Group translations, paraphrases and minor substitutions under one scenario before assigning `split`. Aim for 70/15/15 by family across `train`, `validation` and `test`, with positive and negative examples for each intent in each split. Freeze this manual allocation. The loader rejects crossed families and conflicting duplicates. It keeps the first matching wording within a family after Unicode NFKC, case folding and whitespace normalization. Semantic grouping requires human review. The dataset revision hashes the UTF-8 CSV with normalized line endings and no BOM.

## Reviewed experiment

```powershell
uv run --locked python -m api.intent audit
uv run --locked python -m api.intent train
# Review validation.json and freeze the experiment before the final test.
uv run --locked python -m api.intent evaluate
uv run --locked python -m api.intent predict "Explain binary search"
```

`audit` accepts incomplete partitions and lists reviewed coverage per split, language and intent, ambiguous families, compound counts and removed duplicate IDs. Training requires all three partitions and at least two labels with both classes in training. It records any excluded labels. Each fitted label needs positives and negatives for validation. A narrower pilot must explicitly disclose missing classes.

Both systems use the same training rows. The baseline always returns the most frequent individual label, breaking ties by label order. Word unigrams/bigrams and within-word character 3–5 grams use separate lowercase, L2-normalized TF-IDF blocks fitted only on training wording. Balanced one-vs-rest logistic regression uses seed 601. For each label choose the lowest threshold maximizing validation F1 on the manifest grid. The independent sigmoid scores need no sum-to-one constraint. Treat them as uncalibrated.

Inspect `.local/models/intent/reviewed/validation.json` before opening the held-out split. The separate evaluation command checks the dataset revision and writes `test.json` for both systems on identical IDs. Preserve each report with its matching manifest. Never tune on test errors. The report includes the following measures.

- Row support, predicted count, precision, recall and F1 per intent. Undefined precision or unsupported recall/F1 is null. Macro-F1 averages labels with positive test support. Review missing, untrained and single-family flags before interpreting it.
- Exact label-set match overall and on compound requests only (null without compounds), clarification rate, error counts by language, and error IDs with family, origin, expected and predicted labels. Resolve IDs against the local CSV for qualitative review.
- Mean single-request CPU inference latency measured with a high-resolution elapsed timer, including text transformation and decision logic, excluding disk load. Report machine and sample counts when publishing results.

Gold ambiguity flags are descriptive only. Text-only comparisons never pass them to inference. A clarification returns an empty prediction and counts as a miss on labeled rows.

## P12 contract · `unihub.intent.v1`

Call `api.intent.model.predict(path, message, ambiguous_course=False)` with the reviewed `Path`. Resolve course context separately and pass `ambiguous_course=True` when necessary. The CLI exposes `--ambiguous-course`. Smoke requires explicit opt-in and is excluded from normal inference. The output always includes `contract`, `mode`, `model_revision`, `status`, `reason`, `intents`, `scores` and `can_write=false`.

| Status | Consumer behavior |
| --- | --- |
| `predicted` | Treat the ordered labels as suggestions. A sole `out_of_scope` signals an unsupported request. |
| `clarify` | Ask for detail. Reasons are `low_confidence`, `ambiguous_course` or `conflicting_intents`. Scores are present and intents are empty. |
| `unavailable` | Report missing or incompatible inference. Scores and intents are empty, mode and model revision are null. Keep other functionality available. Regenerate the artifact after version changes. |

No prediction grants access, dispatches a tool or authorizes a write. Keep server ownership checks, deterministic grade rules, approved evidence, exact previews and replay-safe confirmation in their existing services. P06 introduces no live routing or UI.
