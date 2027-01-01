# P07 - Personal dashboard and first discussion rehearsal

- **Model:** GPT-6.2 Sol (`gpt-6.2-sol`)
- **Reasoning:** Medium
- **Branch:** `p07-dashboard`
- **Depends on:** P02, P05
- **Milestone:** 1 · D08

Paste everything below the line into a new Codex thread.

---

Phase P07 of UniHub (D08). Join the first demonstration into one student journey and show what was actually verified. Follow `AGENTS.md` and applicable local instructions. Work only on P07. Inspect the active branch and preserve existing edits.

## Read first

- `docs/PROGRESS.md` — specifically P02, P05.
- `docs/09-DELIVERY.md` — ticket D08 and the regression cases relevant to this phase.
- `docs/03-UX.md` — Interaction details and dashboard route
- `docs/06-API.md` — Widget preferences
- `docs/09-DELIVERY.md` — First discussion and five-minute rehearsal
- `examples/demo.json` — synthetic cases only
- `docs/06-API.md` — P02 read-only target preview. Check `docs/04-ARCHITECTURE.md` for local readiness and measurement requirements.

Check the existing contracts and list the files you expect to change briefly. Then implement and test the work in the actual project. If resuming, verify the current diff before repeating any steps.

## Visual scope

Read [docs/10-DESIGN-SYSTEM.md](../docs/10-DESIGN-SYSTEM.md) and inspect [01](../docs/design-references/01-dashboard.png), [11](../docs/design-references/11-mobile-dashboard.png), [02](../docs/design-references/02-grades.png) with the matching HTML/CSS in `docs/design-references/source/` before implementation. Use the original campus art, greeting, widget grid and single-column mobile layout. Render only available widgets, including saved notes. Defer practice, planner, GPA and streak content until their services exist.
Verify the P1.5 entry in `docs/PROGRESS.md` and reuse its shared components. Follow the visual checks in section 5. The images govern presentation only. Keep all behavior, exclusions and tests below.

## Build

1. Render useful widgets for the current term, chosen target, latest approved resource and saved notes from real services. Give empty widgets a working next action. Hide unfinished features.
2. Add show, hide, reorder and restore-default controls with keyboard alternatives. Persist layout per student with validated IDs and graceful fallback for removed widgets.
3. Retain course and resource context when moving between the dashboard, reader and notes. Use the approved shell in narrow and desktop layouts.
4. Prepare the five-minute demo sequence. Check P06 evidence separately and state whether the intent pilot is integrated, separate or pending. Summarize D01–D08 with actual gaps.
5. Add an explicit Save, Change and Clear flow for a private course target per official enrollment. Store the chosen percentage, band or Just Pass with revision checks. Keep preview read-only and the cumulative GPA goal independent. Recompute the display via P02 against current marks and the attempt policy, showing missing inputs, impossibility or the completed outcome as appropriate.
6. Document stable widget IDs and how later phases add GPA (P08), practice (P09), alerts (P10), tasks and dates (P11), and streaks (P14). Preserve saved order and hidden choices when widgets become available. Keep unavailable features hidden.
7. Rehearse twice from clean synthetic setup. Record timings, memory, citation checks and fallback behavior on the intended demo device when available. Prioritize D01–D06 if time is limited and explicitly report D07 and D08 gaps.

## Tests

- Hide a widget, reorder another, refresh and sign in as a second user. Verify layout and data isolation.
- Walk through 85%, impossible and Just Pass, open page 2, ask a supported and unsupported question, save a note and return to its source.
- Check the fallback walkthrough with generation unavailable and verify Arabic labels at narrow width.
- Preview several targets without saving. Save one, sign in again, edit marks and verify a fresh calculation. Check stale updates, clearing, separate retakes and denial for a second student. Verify no changes to marks or GPA goals.
- Run the full 55, impossible, 24 sequence, verify the page 2 citation and one saved note, then disable generation and check the calculator, reader, search and existing notes remain usable (T12).

## Not in this phase

New learning modules, manufactured analytics, unrelated page redesign or claiming incomplete pilot work.

## Done when

- [ ] Capture the in-scope app states with Playwright, compare with the linked targets and fix visual drift. Log exact matches, partial coverage and remaining differences separately from offline reference checks.

- [ ] The first demonstration is reproducible and the milestone checklist distinguishes tested features from missing evidence.
- [ ] The selected course goal survives a new session only after an explicit save. Record the real provider and pilot status and the deferred widget contracts.
- [ ] Run the documented lint, type checks, tests and build for the affected apps. Record commands and observed results.
- [ ] Append `docs/PROGRESS.md` section P07 with evidence, changed contracts, decisions, deferred work and open questions.
- [ ] When green, make a local commit of this phase's files only if allowed by the repository workflow. Suggested message `P07: personal dashboard and first discussion rehearsal`. Otherwise report the pending diff. Never push or merge.

Give a brief Egyptian Arabic handoff including the working demo steps and any blocked checks. Stop after P07. Do not begin another phase.
