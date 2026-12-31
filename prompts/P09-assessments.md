# P09 - Fixed-template quizzes and exam attempts

- **Model:** GPT-6.3 Astra (`gpt-6.3-astra`)
- **Reasoning:** High
- **Branch:** `p09-assessments`
- **Depends on:** P03
- **Milestone:** 2 · C02

Paste everything below the line into a new Codex thread.

---

Phase P09 of UniHub (C02). Run timed, student-requested practice and exams without contaminating university marks. Follow `AGENTS.md` and applicable local instructions. Work only on P09. Inspect the active branch and preserve existing edits.

## Read first

- `docs/PROGRESS.md` — specifically P03.
- `docs/09-DELIVERY.md` — ticket C02 and the regression cases relevant to this phase.
- `docs/02-RULES.md` — D. Assessment lifecycle
- `docs/05-DATA.md` — Practice entities
- `docs/06-API.md` — Practice operations
- `docs/07-AI.md` — Question source boundaries

Check the existing contracts and list the files you expect to change briefly. Then implement and test the work in the actual project. If resuming, verify the current diff before repeating any steps.

## Visual scope

Read [docs/10-DESIGN-SYSTEM.md](../docs/10-DESIGN-SYSTEM.md) and inspect [05](../docs/design-references/05-practice.png), [03](../docs/design-references/03-reader.png) with the matching HTML/CSS in `docs/design-references/source/` before implementation. Match the question, choice, navigator, review flag, timer and submission controls. Show pause only in practice. Preserve the scope selector and result/export flows.
Verify the P1.5 entry in `docs/PROGRESS.md` and reuse its shared components. Follow the visual checks in section 5. The images govern presentation only. Keep all behavior, exclusions and tests below.

## Build

1. Implement versioned templates for quick, chapter, midterm, final and revision assessments. Fix count, difficulty mix, marks and time. Snapshot eligible reviewed questions and citations across selected sources. Return explicit shortages.
2. Implement the eight formats from the product scope including matching, problem solving and static code review. Generate only on request from supported passages and keep unreviewed items out of the published bank. Hide keys until submission.
3. Persist attempt items, answers, review flags, timer and submission state. Use a server deadline for simulation and track remaining practice time on pause. Handle expiry, reconnect and duplicate submission atomically.
4. Grade objective items by key and open items by evidence-backed rubrics with partial credit and pending review. Never execute submitted code.
5. Build the student scope selector, attempt player, results, evidence links and PDF export with or without answers. Keep official marks entirely separate.

## Tests

- Test all eight formats, fixed mix, multi-source provenance and a shortage without padding.
- Use a controlled clock for practice pause, simulation exit, deadline expiry and simultaneous auto/manual submission.
- Verify hidden keys, partial scores, unchanged GPA, no code execution and answer-free export.

## Not in this phase

Adaptive tests, student-selected question counts, automatic unsolicited exams or peer challenges.

## Done when

- [ ] Capture the in-scope app states with Playwright, compare with the linked targets and fix visual drift. Log exact matches, partial coverage and remaining differences separately from offline reference checks.

- [ ] A student can complete both modes, reload safely and export the correct result from immutable snapshots.
- [ ] Run the documented lint, type checks, tests and build for the affected apps. Record commands and observed results.
- [ ] Append `docs/PROGRESS.md` section P09 with evidence, changed contracts, decisions, deferred work and open questions.
- [ ] When green, make a local commit of this phase's files only if allowed by the repository workflow. Suggested message `P09: fixed-template quizzes and exam attempts`. Otherwise report the pending diff. Never push or merge.

Give a brief Egyptian Arabic handoff including the working demo steps and any blocked checks. Stop after P09. Do not begin another phase.
