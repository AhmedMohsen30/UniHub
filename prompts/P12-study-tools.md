# P12 - Unified assistant, study tools and rescue mode

- **Model:** GPT-6.3 Astra (`gpt-6.3-astra`)
- **Reasoning:** High
- **Branch:** `p12-study-tools`
- **Depends on:** P04, P06, P08, P09, P10, P11
- **Milestone:** 2 · C05

Paste everything below the line into a new Codex thread.

---

Phase P12 of UniHub (C05). Connect the assistant to verified application tools and keep personal context separate from academic evidence. Follow `AGENTS.md` and applicable local instructions. Work only on P12. Inspect the active branch and preserve existing edits.

## Read first

- `docs/PROGRESS.md` — specifically P04, P06, P08, P09, P10, P11.
- `docs/09-DELIVERY.md` — ticket C05 and the regression cases relevant to this phase.
- `docs/07-AI.md` — Specialized capabilities, evidence and orchestration
- `docs/03-UX.md` — Assistant and reader flows
- `docs/08-ML.md` — Intent classification interface
- `docs/02-RULES.md` — E. Planning limits

Check the existing contracts and list the files you expect to change briefly. Then implement and test the work in the actual project. If resuming, verify the current diff before repeating any steps.

## Visual scope

Read [docs/10-DESIGN-SYSTEM.md](../docs/10-DESIGN-SYSTEM.md) and inspect [03](../docs/design-references/03-reader.png), [12](../docs/design-references/12-mobile-note.png), [04](../docs/design-references/04-planner.png) with the matching HTML/CSS in `docs/design-references/source/` before implementation. Match the shared conversation, selected-page context, study controls and mobile sheet. Show precise previews and use the planner layout for rescue proposals.
Verify the P1.5 entry in `docs/PROGRESS.md` and reuse its shared components. Follow the visual checks in section 5. The images govern presentation only. Keep all behavior, exclusions and tests below.

## Build

1. Use P06 inference with a transparent fallback when unavailable. Map intents to typed capabilities. For compound requests, verify user scope and call existing calculators before planning. Register only working capabilities and distinguish missing dependencies.
2. Add conversation search, rename, deletion, private memory, speech-to-text with editable transcript, temporary image/file question context and style controls. Never train on or index attachments. Clear expired temporary content.
3. Connect highlights, summary, private notes, flashcards, spaced review and task conversion. Require an exact confirmable preview for every assistant mutation. Reuse P05 and P11.
4. Implement exam rescue using real availability, student-reported coverage, reviewed sources and confirmed deadlines. Show priorities and overflow. Start a practice exam only when requested.
5. Connect P02, P08–P10 tools through their service contracts. Report missing integrations as blockers and test each connected capability.

## Tests

- Test mixed Arabic and English, a compound grade-and-plan request, unclear reference and unavailable classifier.
- Verify deleted conversations stop feeding memory, temporary attachments cannot become evidence and unsupported content abstains.
- Test cancellation, confirmation replay, unknown dates and an urgent plan that cannot fit. No unsolicited exam is created.

## Not in this phase

Student messages, voice output, CV handling, automatic exams or arbitrary code execution.

## Done when

- [ ] Capture the in-scope app states with Playwright, compare with the linked targets and fix visual drift. Log exact matches, partial coverage and remaining differences separately from offline reference checks.

- [ ] The student can move from a sourced explanation to a confirmed study action, with truthful status for every integrated capability.
- [ ] Run the documented lint, type checks, tests and build for the affected apps. Record commands and observed results.
- [ ] Append `docs/PROGRESS.md` section P12 with evidence, changed contracts, decisions, deferred work and open questions.
- [ ] When green, make a local commit of this phase's files only if allowed by the repository workflow. Suggested message `P12: unified assistant, study tools and rescue mode`. Otherwise report the pending diff. Never push or merge.

Give a brief Egyptian Arabic handoff including the working demo steps and any blocked checks. Stop after P12. Do not begin another phase.
