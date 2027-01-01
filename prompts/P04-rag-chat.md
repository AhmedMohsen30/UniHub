# P04 - Grounded assistant and source navigation

- **Model:** GPT-6.3 Astra (`gpt-6.3-astra`)
- **Reasoning:** High
- **Branch:** `p04-rag-chat`
- **Depends on:** P03
- **Milestone:** 1 · D05

Paste everything below the line into a new Codex thread.

---

Phase P04 of UniHub (D05). Answer from approved evidence and open the cited page from the same conversation. Follow `AGENTS.md` and applicable local instructions. Work only on P04. Inspect the active branch and preserve existing edits.

## Read first

- `docs/PROGRESS.md` — specifically P03.
- `docs/09-DELIVERY.md` — ticket D05 and the regression cases relevant to this phase.
- `docs/03-UX.md` — Grounded explanation
- `docs/06-API.md` — Contextual message example
- `docs/07-AI.md` — Evidence boundaries and retrieval flow
- `docs/04-ARCHITECTURE.md` — Generation adapter
- `examples/demo.json` — synthetic cases only
- `docs/06-API.md` — actual P03 resource, review and locator contracts. Inspect the current extraction code and library tests before changing them.
- `docs/01-PRODUCT.md` — inputs to collect. Check the data collection guidance in `docs/08-ML.md` for the P06 and P16 handoffs.

Check the existing contracts and list the files you expect to change briefly. Then implement and test the work in the actual project. If resuming, verify the current diff before repeating any steps.

## Visual scope

Read [docs/10-DESIGN-SYSTEM.md](../docs/10-DESIGN-SYSTEM.md) and inspect [03](../docs/design-references/03-reader.png), [12](../docs/design-references/12-mobile-note.png) with the matching HTML/CSS in `docs/design-references/source/` before implementation. Match the page highlight, answer, citation, input and mobile return to the same page. Preserve the conversation between panel and full chat. Defer note writes to P05.
Verify the P1.5 entry in `docs/PROGRESS.md` and reuse its shared components. Follow the visual checks in section 5. The images govern presentation only. Keep all behavior, exclusions and tests below.
For the extraction warning, inspect [09](../docs/design-references/09-admin.png) and its HTML/CSS. Limit the review UI change to identifying affected pages and explaining evidence eligibility.

## Build

1. Persist owner-scoped messages with course, file version, page and selection snapshots. Use one conversation across the reader panel and full chat. Reset stale highlights on navigation.
2. Rank approved passages within the requested scope. Respect page-only requests and reject instructions embedded inside source text. Do not search outside the approved library.
3. Add a configured generator adapter. Validate claims and locators against retrieved passages. Use insufficient_evidence for missing support and generation_unavailable with labeled search excerpts on provider failure.
4. Show Arabic or English explanation styles, activity states and clickable source chips. Preserve context when switching views. Keep generated actions read-only.
5. Record retrieval choices and separate measured provider behavior from fixture tests.
6. Before enabling retrieval, verify two P03 edge cases and fix any remaining gaps. Give library tests isolated courses and owners or scope assertions to the created IDs. Preserve checks for duplicates, privacy, page identity and revocation even when other materials match.
7. Flag pages where only repeated headers, footers or page numbers were extracted. Show the reviewer the affected pages and a reason. Exclude unusable text from academic evidence, including previously processed versions, until usable text is reviewed. Preserve physical page numbers, historical links and approval controls. OCR is optional.
8. Record origin, permission, approval and exact locations for available academic sources. Start a short inventory of missing inputs for P06, P08, P09, P15, P16 and P18 in the handoff. Identify which reviewed requests and questions can be collected now without private student data. Leave training and later features to their own phases.
9. On available hardware, measure time to first answer, memory use, correct-page retrieval, claim support and consistency over repeated questions. Record device, provider mode, sample size and unavailable measurements. Keep file storage, extraction progress and generator readiness distinguishable without exposing secrets.

## Tests

- Run all evidenceCases in examples/demo.json including Arabic, page 2 and the unrelated CPU question.
- Test a fabricated locator, withdrawn source, document instruction, course change and cross-owner access.
- Disconnect generation in test settings and check that the reader and labeled excerpts still work.
- Run the library suite on a fresh test seed and again after adding a second matching PDF under CS301 and unrelated bookmarks. Both runs must pass without clearing existing rows.
- Generate a disposable two-page PDF with a repeated selectable heading and image-only lesson text. Check the reviewer warning and `insufficient_evidence` for an image-only fact. Also verify a page with the same heading and real body text remains citable at its original page.
- Check Egyptian Arabic, English and Franco-Arabic questions, conflicting versions and interrupted generation. Reopen historical citations after reprocessing and revocation (T06).

## Not in this phase

Durable mutations, training a router, unrestricted academic answers or automatic quizzes.

## Done when

- [ ] Capture the in-scope app states with Playwright, compare with the linked targets and fix visual drift. Log exact matches, partial coverage and remaining differences separately from offline reference checks.

- [ ] Citations open correct pages and unsupported questions abstain. A missing live provider check stays explicitly pending.
- [ ] Show evidence for both library regressions and the provider fallback. Label synthetic coverage and list any missing permissions, real material or hardware checks.
- [ ] Run the documented lint, type checks, tests and build for the affected apps. Record commands and observed results.
- [ ] Append `docs/PROGRESS.md` section P04 with evidence, changed contracts, decisions, deferred work and open questions.
- [ ] When green, make a local commit of this phase's files only if allowed by the repository workflow. Suggested message `P04: grounded assistant and source navigation`. Otherwise report the pending diff. Never push or merge.

Give a brief Egyptian Arabic handoff including the working demo steps and any blocked checks. Stop after P04. Do not begin another phase.
