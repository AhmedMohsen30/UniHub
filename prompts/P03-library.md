# P03 - Reviewed library and versioned PDF reader

- **Model:** GPT-6.2 Sol (`gpt-6.2-sol`)
- **Reasoning:** High
- **Branch:** `p03-library`
- **Depends on:** P01, P1.5
- **Milestone:** 1 · D04

Paste everything below the line into a new Codex thread.

---

Phase P03 of UniHub (D04). Turn a reviewed PDF into an accessible source with stable page references. Follow `AGENTS.md` and applicable local instructions. Work only on P03. Inspect the active branch and preserve existing edits.

## Read first

- `docs/PROGRESS.md` — specifically P01.
- `docs/09-DELIVERY.md` — ticket D04 and the regression cases relevant to this phase.
- `docs/01-PRODUCT.md` — R05 and R13
- `docs/03-UX.md` — Admin publication
- `docs/04-ARCHITECTURE.md` — Ingestion
- `docs/05-DATA.md` — ResourceVersion, Passage and ProcessingJob
- `docs/07-AI.md` — Evidence boundaries
- `examples/demo.json` — synthetic cases only

Check the existing contracts and list the files you expect to change briefly. Then implement and test the work in the actual project. If resuming, verify the current diff before repeating any steps.

## Visual scope

Read [docs/10-DESIGN-SYSTEM.md](../docs/10-DESIGN-SYSTEM.md) and inspect [03](../docs/design-references/03-reader.png), [09](../docs/design-references/09-admin.png) with the matching HTML/CSS in `docs/design-references/source/` before implementation. Match the reader toolbar, page and provenance plus the review workflow. Keep the reading area usable without P04 chat. Preserve the separate approval and publication steps.
Verify the P1.5 entry in `docs/PROGRESS.md` and reuse its shared components. Follow the visual checks in section 5. The images govern presentation only. Keep all behavior, exclusions and tests below.

## Build

1. Implement admin draft upload and external URL metadata with institution, course, level, language and type. Store academic files separately. A link without usable reviewed text is browse-only.
2. Extract text by physical page with optional printed label. Suggest chapters, topics and lessons. Store stable passages keyed by version and ordinal. Hold unreadable scans for review.
3. Build job status, preview, retry and explicit approval. Publish atomically. Retain earlier locators subject to approval. Avoid duplicate passages on replay.
4. Add subject-first search, optional university browsing, filters, bookmarks, permitted downloads and a versioned page viewer.
5. Generate a team-labeled synthetic two-page PDF from examples/demo.json if real approved material is unavailable.

## Tests

- Verify draft and failed documents stay out of student search. Reject student publication.
- Open the circular wait passage on page 2. Check an empty scan, a retry, reprocessing and a revoked version.
- Exercise a browse-only link, filters and direct navigation after refresh.

## Not in this phase

Generated answers, speech, social uploads or claiming the synthetic example came from a university.

## Done when

- [ ] Capture the in-scope app states with Playwright, compare with the linked targets and fix visual drift. Log exact matches, partial coverage and remaining differences separately from offline reference checks.

- [ ] Each indexed passage has a reviewed version and a locator that opens the correct physical page.
- [ ] Run the documented lint, type checks, tests and build for the affected apps. Record commands and observed results.
- [ ] Append `docs/PROGRESS.md` section P03 with evidence, changed contracts, decisions, deferred work and open questions.
- [ ] When green, make a local commit of this phase's files only if allowed by the repository workflow. Suggested message `P03: reviewed library and versioned pdf reader`. Otherwise report the pending diff. Never push or merge.

Give a brief Egyptian Arabic handoff including the working demo steps and any blocked checks. Stop after P03. Do not begin another phase.
