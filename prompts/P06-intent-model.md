# P06 - Intent classifier and reproducible pilot

- **Model:** GPT-6.3 Astra (`gpt-6.3-astra`)
- **Reasoning:** High
- **Branch:** `p06-intent-model`
- **Depends on:** P00
- **Milestone:** 1 · D07

Paste everything below the line into a new Codex thread.

---

Phase P06 of UniHub (D07). Train a measurable intent classifier without relying on private chat data. Follow `AGENTS.md` and applicable local instructions. Work only on P06. Inspect the active branch and preserve existing edits.

## Read first

- `docs/PROGRESS.md` — specifically P00.
- `docs/09-DELIVERY.md` — ticket D07 and the regression cases relevant to this phase.
- `docs/08-ML.md` — Model A and data collection
- `docs/07-AI.md` — One conversation, specialized capabilities
- `docs/04-ARCHITECTURE.md` — Local ML inference

Check the existing contracts and list the files you expect to change briefly. Then implement and test the work in the actual project. If resuming, verify the current diff before repeating any steps.

## Visual scope

Read [docs/10-DESIGN-SYSTEM.md](../docs/10-DESIGN-SYSTEM.md) and inspect [03](../docs/design-references/03-reader.png), [12](../docs/design-references/12-mobile-note.png) with the matching HTML/CSS in `docs/design-references/source/` before implementation. These show future P12 consumers only. Keep this classifier phase free of UI work.
The references confer no new features or training data. Keep the existing evaluation and privacy requirements.

## Build

1. Define reviewed rows with example ID, original wording, language variant, multi-label intents, origin and family ID. Include Egyptian Arabic, English, Franco and mixed text, plus ambiguous and compound requests.
2. Validate labels, remove duplicates and keep translations and paraphrases in one split. Fit features only on training rows. Store split IDs and seed.
3. Compare a most-frequent baseline against word and character TF-IDF with a one-vs-rest logistic classifier. Set thresholds using validation data. Save preprocessing, labels and model revision together.
4. Provide a local prediction command for a new request, mixed request and low-confidence clarification. Predictions cannot authorize writes. Document the contract for P12.
5. If usable data is missing, create a review queue, pipeline and synthetic smoke run. Mark the empirical pilot incomplete until reviewed data supports real evaluation.
6. Prepare a dataset card and annotation guide. Use independently authored, permission-reviewed requests for held-out evaluation. Track reviewed family counts by intent and language, ambiguous cases and remaining gaps. The proposed 20 families per initial intent are a collection target only.
7. Package a versioned manifest with dataset revision, grouped split IDs, label definitions, thresholds, seed, dependency versions, exact training and inference commands, preprocessing and artifact location. Keep raw private data and local binaries out of Git.

## Tests

- Fail validation on duplicate IDs, missing labels and a family crossing splits.
- Reload the artifact in a clean process and compare predictions. Test an unseen out-of-scope message.
- Report real sample counts, per-label scores, macro-F1 and error examples with provenance. Never report smoke tests as evaluation.
- Compare both systems on identical held-out families. Report precision and recall per label, exact match for compound requests, errors by language, clarification rate and CPU latency alongside macro-F1. Flag missing classes or insufficient samples.
- Run one held-out request and one uncertain request for D07. Verify a missing or incompatible artifact produces an explicit unavailable state that P12 can distinguish from a low-confidence prediction.

## Not in this phase

Live multi-agent routing, training an LLM, private transcript collection or difficulty prediction.

## Done when

- [ ] Record that visual checks do not apply to this model-only phase.

- [ ] A reproducible pilot and genuine evaluation are available. Missing labels remain a recorded blocker to full completion.
- [ ] The handoff gives P07 a reproducible pilot demonstration and P12 a versioned inference contract, or specifies exactly which evidence is still missing.
- [ ] Run the documented lint, type checks, tests and build for the affected apps. Record commands and observed results.
- [ ] Append `docs/PROGRESS.md` section P06 with evidence, changed contracts, decisions, deferred work and open questions.
- [ ] When green, make a local commit of this phase's files only if allowed by the repository workflow. Suggested message `P06: intent classifier and reproducible pilot`. Otherwise report the pending diff. Never push or merge.

Give a brief Egyptian Arabic handoff including the working demo steps and any blocked checks. Stop after P06. Do not begin another phase.
