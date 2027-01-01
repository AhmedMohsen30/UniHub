# P05 - Confirmed actions and private notes

- **Model:** GPT-6.2 Sol (`gpt-6.2-sol`)
- **Reasoning:** High
- **Branch:** `p05-note-actions`
- **Depends on:** P04
- **Milestone:** 1 · D06

Paste everything below the line into a new Codex thread.

---

Phase P05 of UniHub (D06). Persist a cited answer only after explicit student confirmation. Follow `AGENTS.md` and applicable local instructions. Work only on P05. Inspect the active branch and preserve existing edits.

## Read first

- `docs/PROGRESS.md` — specifically P04.
- `docs/09-DELIVERY.md` — ticket D06 and the regression cases relevant to this phase.
- `docs/05-DATA.md` — ActionProposal, Note and Citation
- `docs/06-API.md` — Actions and confirmations
- `docs/07-AI.md` — Retrieval flow steps 6–7

Check the existing contracts and list the files you expect to change briefly. Then implement and test the work in the actual project. If resuming, verify the current diff before repeating any steps.

## Visual scope

Read [docs/10-DESIGN-SYSTEM.md](../docs/10-DESIGN-SYSTEM.md) and inspect [12](../docs/design-references/12-mobile-note.png), [03](../docs/design-references/03-reader.png) with the matching HTML/CSS in `docs/design-references/source/` before implementation. Match the private note preview and its source, cancel and confirm controls. Show exactly the payload being saved. Keep the note link usable after reload.
Verify the P1.5 entry in `docs/PROGRESS.md` and reuse its shared components. Follow the visual checks in section 5. The images govern presentation only. Keep all behavior, exclusions and tests below.

## Build

1. Create typed action proposals with owner, source message, exact payload, expected version, expiry and state. Enable save_note only.
2. Implement preview, cancel and confirm. Revalidate owner and source on confirm and save one result transactionally. Bind retries to the original note ID.
3. Show title, excerpt and source before confirmation. If edited, replace the old preview. Handle dismissal, keyboard cancellation and successful saves.
4. Build a private note list and detail view with links to the original version or a clear unavailable state. Document the action service for later task and card saves.
5. Document how the confirmation service binds an exact preview to one owner, conversation, source version, revision and result ID. Define how later task, card and project actions can reuse it. Keep only note saving enabled here.
6. Keep a saved note readable by its owner when its source is withdrawn. Mark the original link unavailable and prevent a new save from a withdrawn or unsupported answer.

## Tests

- Preview and cancel without adding a note. Confirm twice concurrently and verify one durable row.
- Reject another owner, payload substitution, stale revision and expired preview.
- Refresh and follow the note back to its exact source. Verify owner isolation.
- Use two independent sessions for the same student to race confirmations, then retry after a lost response. Both successful responses must identify the same note. Revoke a source between preview and confirmation and verify zero new notes.
- Reprocess the PDF after saving. Open the note in a fresh session, follow its original physical page, then revoke that version and verify no redirect to a replacement page.

## Not in this phase

Flashcard or task writes, automatic actions or public notes.

## Done when

- [ ] Capture the in-scope app states with Playwright, compare with the linked targets and fix visual drift. Log exact matches, partial coverage and remaining differences separately from offline reference checks.

- [ ] One explicit confirmation produces one private note that survives a fresh session.
- [ ] T07 passes across sessions. The handoff records the transaction, replay and source validation rules for P11, P12 and P15.
- [ ] Run the documented lint, type checks, tests and build for the affected apps. Record commands and observed results.
- [ ] Append `docs/PROGRESS.md` section P05 with evidence, changed contracts, decisions, deferred work and open questions.
- [ ] When green, make a local commit of this phase's files only if allowed by the repository workflow. Suggested message `P05: confirmed actions and private notes`. Otherwise report the pending diff. Never push or merge.

Give a brief Egyptian Arabic handoff including the working demo steps and any blocked checks. Stop after P05. Do not begin another phase.
