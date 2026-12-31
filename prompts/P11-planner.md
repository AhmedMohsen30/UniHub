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

Check the existing contracts and list the files you expect to change briefly. Then implement and test the work in the actual project. If resuming, verify the current diff before repeating any steps.

## Build

1. Collect timezone, lectures, optional known deadlines, availability, course difficulty, maximum daily minutes, fixed commitments and optional rest days. Unknown dates stay unknown.
2. Write a scheduling service that returns proposed slots, reasons and unscheduled minutes. Prevent collisions and enforce the daily ceiling. Preserve existing tasks when a plan is only previewed.
3. Build day, week and month views with drag and keyboard edits, task completion, time logging, optional Pomodoro, reminders and spaced review scheduling hooks.
4. On missed work notify the student. On request show the difference, extra workload and unallocated time. Use the P05 confirmation service for assistant changes, reject stale previews and retain a history of plan versions.

## Tests

- A 180-minute request with 135 available leaves 45 unscheduled. Check rest days and no deadline.
- Exercise overlapping edits, repeated reminder delivery, day boundaries, timer pause and a stale preview.
- Reject silent rescheduling. Confirm once and verify one active plan with unchanged commitments.

## Not in this phase

Automatic weekly rebuilding, hidden overtime, ranking or invented deadlines.

## Done when

- [ ] A student can preview, cancel or accept a recovery plan without losing tasks or exceeding agreed limits.
- [ ] Run the documented lint, type checks, tests and build for the affected apps. Record commands and observed results.
- [ ] Append `docs/PROGRESS.md` section P11 with evidence, changed contracts, decisions, deferred work and open questions.
- [ ] When green, make a local commit of this phase's files only if allowed by the repository workflow. Suggested message `P11: calendar, tasks, time tracking and recovery`. Otherwise report the pending diff. Never push or merge.

Give a brief Egyptian Arabic handoff including the working demo steps and any blocked checks. Stop after P11. Do not begin another phase.
