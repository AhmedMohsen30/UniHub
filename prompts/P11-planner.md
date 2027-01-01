# P11 - Calendar, tasks, time tracking and recovery

- **Model:** GPT-6.3 Astra (`gpt-6.3-astra`)
- **Reasoning:** High
- **Branch:** `p11-planner`
- **Depends on:** P05
- **Milestone:** 2 · C04

Paste everything below the line into a new Codex thread.

---

Phase P11 of UniHub (C04). Build an optional plan that respects commitments even when deadlines are tight. Follow `AGENTS.md` and applicable local instructions. Work only on P11. Inspect the active branch and preserve existing edits.

## Read first

- `docs/PROGRESS.md` — specifically P05.
- `docs/09-DELIVERY.md` — ticket C04 and the regression cases relevant to this phase.
- `docs/02-RULES.md` — E. Plans, motivation and community
- `docs/05-DATA.md` — Planning
- `docs/06-API.md` — Plans and calendar
- `docs/07-AI.md` — Example orchestration
- `docs/PROGRESS.md` — verify P07 dashboard and saved targets, P08 academic results and P10 mistake links for the corresponding integrations. Keep the standalone planner usable if a dependency is missing.

Check the existing contracts and list the files you expect to change briefly. Then implement and test the work in the actual project. If resuming, verify the current diff before repeating any steps.

## Visual scope

Read [docs/10-DESIGN-SYSTEM.md](../docs/10-DESIGN-SYSTEM.md) and inspect [04](../docs/design-references/04-planner.png), [01](../docs/design-references/01-dashboard.png), [11](../docs/design-references/11-mobile-dashboard.png), [02](../docs/design-references/02-grades.png) with the matching HTML/CSS in `docs/design-references/source/` before implementation. Match the week grid, task colors, time labels and dashboard task list. Extend this layout to day/month, preview, confirmation and unscheduled time. Enable planning from a grade only with a working route.
Verify the P1.5 entry in `docs/PROGRESS.md` and reuse its shared components. Follow the visual checks in section 5. The images govern presentation only. Keep all behavior, exclusions and tests below.
For the entry from a mistake, also inspect [10](../docs/design-references/10-insights.png) and its HTML/CSS. Preserve the return path to the selected error.

## Build

1. Collect timezone, lectures, optional known deadlines, availability, course difficulty, maximum daily minutes, fixed commitments and optional rest days. Unknown dates stay unknown.
2. Write a scheduling service that returns proposed slots, reasons and unscheduled minutes. Prevent collisions and enforce the daily ceiling. Preserve existing tasks when a plan is only previewed.
3. Build day, week and month views with drag and keyboard edits, task completion, time logging, optional Pomodoro, reminders and spaced review scheduling hooks.
4. On missed work notify the student. On request show the difference, extra workload and unallocated time. Use the P05 confirmation service for assistant changes, reject stale previews and retain a history of plan versions.
5. Add a planning entry point from a course goal and a revision task preview from a P10 mistake. Resolve the current enrollment, mistake and source on the server. Show the exact title, course, duration, local time, source and calendar effect before confirmation. Preserve a route back to the original evidence.
6. Use P05 confirmation for the proposed task. Recheck ownership, source availability, relevant revisions and capacity at confirmation. Return the same task on a successful replay. Connect today's tasks, known upcoming dates and missed-task notices to P07, respecting visibility settings.

## Tests

- A 180-minute request with 135 available leaves 45 unscheduled. Check rest days and no deadline.
- Exercise overlapping edits, repeated reminder delivery, day boundaries, timer pause and a stale preview.
- Reject silent rescheduling. Confirm once and verify one active plan with unchanged commitments.
- Follow an incorrect answer to its evidence, preview and cancel with zero writes. Confirm a fresh proposal concurrently from two sessions. Verify one task ID, one calendar entry and one dashboard item after reload.
- Change availability, marks or source approval after preview. Reject affected stale proposals and offer a fresh preview. Check another student cannot access the task, mistake or linked private context.

## Not in this phase

Automatic weekly rebuilding, hidden overtime, ranking or invented deadlines.

## Done when

- [ ] Capture the in-scope app states with Playwright, compare with the linked targets and fix visual drift. Log exact matches, partial coverage and remaining differences separately from offline reference checks.

- [ ] A student can preview, cancel or accept a recovery plan without losing tasks or exceeding agreed limits.
- [ ] Demonstrate both grade-to-plan and mistake-to-task flows, including overflow and cancellation. Record any missing upstream integration explicitly.
- [ ] Run the documented lint, type checks, tests and build for the affected apps. Record commands and observed results.
- [ ] Append `docs/PROGRESS.md` section P11 with evidence, changed contracts, decisions, deferred work and open questions.
- [ ] When green, make a local commit of this phase's files only if allowed by the repository workflow. Suggested message `P11: calendar, tasks, time tracking and recovery`. Otherwise report the pending diff. Never push or merge.

Give a brief Egyptian Arabic handoff including the working demo steps and any blocked checks. Stop after P11. Do not begin another phase.
