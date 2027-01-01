# P16 - Question difficulty training and review

- **Model:** GPT-6.3 Astra (`gpt-6.3-astra`)
- **Reasoning:** High
- **Branch:** `p16-difficulty-model`
- **Depends on:** P09
- **Milestone:** 2 · C09

Paste everything below the line into a new Codex thread.

---

Phase P16 of UniHub (C09). Train a second independent model that proposes question difficulty for human review. Follow `AGENTS.md` and applicable local instructions. Work only on P16. Inspect the active branch and preserve existing edits.

## Read first

- `docs/PROGRESS.md` — specifically P09.
- `docs/09-DELIVERY.md` — ticket C09 and the regression cases relevant to this phase.
- `docs/08-ML.md` — Model B and data collection
- `docs/02-RULES.md` — D. Assessment lifecycle
- `docs/05-DATA.md` — Model versions and rubric scores
- `docs/PROGRESS.md` — inspect P09 question provenance and P06 report format. Keep the two models' labels, datasets, artifacts and evaluation results independent.

Check the existing contracts and list the files you expect to change briefly. Then implement and test the work in the actual project. If resuming, verify the current diff before repeating any steps.

## Visual scope

Read [docs/10-DESIGN-SYSTEM.md](../docs/10-DESIGN-SYSTEM.md) and inspect [09](../docs/design-references/09-admin.png) with the matching HTML/CSS in `docs/design-references/source/` before implementation. Use the review panel for question suggestions and human overrides only. Keep model evidence distinct from the published difficulty and respect the current phase scope.
Verify the P1.5 entry in `docs/PROGRESS.md` and reuse its shared components. Follow the visual checks in section 5. The images govern presentation only. Keep all behavior, exclusions and tests below.

## Build

1. Define easy, medium and hard using the agreed rubric. Capture reviewed prompt, concept, format, family, origin, permission and rationale. Resolve a sample of independent reviewer disagreements.
2. Exclude answer keys, explicit level strings and template IDs from features. Group translations and variants before splitting. Compare majority and length baselines with TF-IDF plus a linear SVM.
3. Persist preprocessing, model, seed, labels and split revision. Report macro-F1, per-level recall, confusion matrix and extreme errors. Use a smoke run only as a pipeline check when real labels are missing.
4. Expose the suggestion and artifact version to a reviewer. Store the approved override separately. Snapshot final template difficulty at attempt creation. Connect the inference service to the reviewed question bank.
5. Audit reviewed questions by family, level, subject, format and permission. Keep independently authored evaluation families separate. Treat 30 reviewed families per level as a proposed collection target only. Record actual coverage, disagreements, exclusions and missing labels in a dataset card.
6. Provide annotation rules, versioned split IDs, training and inference commands, dependency versions, artifact location, measured CPU latency, error examples and limitations. Fit features on training data only. Compare all baselines on the same held-out groups and log when inference used a fallback.

## Tests

- Catch overlapping families and label leakage. Reload the model in a fresh process.
- Verify a reviewer override persists and a model change cannot modify an active attempt.
- Compare actual held-out results and record class counts. Distinguish this artifact from the intent classifier.
- Remove the artifact in an isolated test configuration. Verify manual review remains usable, existing difficulty decisions survive and a fallback cannot appear as a measured prediction. Reload the real artifact when available and reproduce an example.

## Not in this phase

Adaptive testing, hidden changes to active templates or claiming that rubric difficulty measures actual student performance.

## Done when

- [ ] Capture the in-scope app states with Playwright, compare with the linked targets and fix visual drift. Log exact matches, partial coverage and remaining differences separately from offline reference checks.

- [ ] A second training run is reproducible and reviewer decisions control the published bank. Missing data blocks claims of full evaluation.
- [ ] Supply an independent Model B report for T15 with reproducible evidence or the exact data gap. Preserve the human decision even if the model performs poorly.
- [ ] Run the documented lint, type checks, tests and build for the affected apps. Record commands and observed results.
- [ ] Append `docs/PROGRESS.md` section P16 with evidence, changed contracts, decisions, deferred work and open questions.
- [ ] When green, make a local commit of this phase's files only if allowed by the repository workflow. Suggested message `P16: question difficulty training and review`. Otherwise report the pending diff. Never push or merge.

Give a brief Egyptian Arabic handoff including the working demo steps and any blocked checks. Stop after P16. Do not begin another phase.
