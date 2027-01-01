# P14 - Task streaks, challenges and university ranking

- **Model:** GPT-6.2 Sol (`gpt-6.2-sol`)
- **Reasoning:** Medium
- **Branch:** `p14-motivation`
- **Depends on:** P11
- **Milestone:** 2 · C07

Paste everything below the line into a new Codex thread.

---

Phase P14 of UniHub (C07). Reward completed tasks consistently while keeping university cohorts separate. Follow `AGENTS.md` and applicable local instructions. Work only on P14. Inspect the active branch and preserve existing edits.

## Read first

- `docs/PROGRESS.md` — specifically P11.
- `docs/09-DELIVERY.md` — ticket C07 and the regression cases relevant to this phase.
- `docs/01-PRODUCT.md` — R11
- `docs/02-RULES.md` — E. Completion counting
- `docs/05-DATA.md` — Motivation
- `docs/06-API.md` — Achievements and leaderboard
- `docs/PROGRESS.md` — verify P07 widget preferences and P11 completion identity. Use the P13 public profile projection when checking T10.

Check the existing contracts and list the files you expect to change briefly. Then implement and test the work in the actual project. If resuming, verify the current diff before repeating any steps.

## Visual scope

Read [docs/10-DESIGN-SYSTEM.md](../docs/10-DESIGN-SYSTEM.md) and inspect [01](../docs/design-references/01-dashboard.png), [11](../docs/design-references/11-mobile-dashboard.png) with the matching HTML/CSS in `docs/design-references/source/` before implementation. Match the streak metric and mobile badge. Reuse card and list styling for challenges, achievements and institution ranking. Preserve all reward and visibility rules.
Verify the P1.5 entry in `docs/PROGRESS.md` and reuse its shared components. Follow the visual checks in section 5. The images govern presentation only. Keep all behavior, exclusions and tests below.

## Build

1. Create a unique rewarded completion per task. Record the student's local date and university at completion. Reopening and completing a task must not issue another reward.
2. Derive streak days, badges and daily course challenges with clear visible criteria. Suggest learning activities without starting exams.
3. Rank students by unique completed tasks in the same institution. Document the chosen reporting period. Display equal ranks for ties, display name and count only. Hide ranking for Other.
4. Build achievement and dashboard views, including empty states and encouraging feedback based on real activity.
5. Connect streaks, achievements and the optional daily challenge to P07 using actual completion events. Reuse the student's widget visibility and order. Keep source tasks, mistake references, grades and course goals private even when a task came from a study recommendation.

## Tests

- Test retry, simultaneous completion, reopen, midnight and several tasks on one day.
- Verify ties, a university change, a different institution and Other. Prevent exposure of underlying task content.
- Check badge idempotence and that opening the app alone never extends a streak.
- Complete a confirmed revision task, reopen it and complete it again across local midnight. Verify one reward, consistent dashboard and leaderboard totals, no second streak day from that task and no public evidence link.
- Hide the widget, refresh and switch accounts. Check independent settings, restricted university access, tied ranks and no leaderboard for Other.

## Not in this phase

XP, levels, cross-university leaderboards, public grades or unsolicited assessment generation.

## Done when

- [ ] Capture the in-scope app states with Playwright, compare with the linked targets and fix visual drift. Log exact matches, partial coverage and remaining differences separately from offline reference checks.

- [ ] A task counts once and the resulting streak and ranking are correct in the student's local time.
- [ ] Show the dashboard and ranking use the same deduplicated completion history. Record the chosen ranking period and time-zone boundaries.
- [ ] Run the documented lint, type checks, tests and build for the affected apps. Record commands and observed results.
- [ ] Append `docs/PROGRESS.md` section P14 with evidence, changed contracts, decisions, deferred work and open questions.
- [ ] When green, make a local commit of this phase's files only if allowed by the repository workflow. Suggested message `P14: task streaks, challenges and university ranking`. Otherwise report the pending diff. Never push or merge.

Give a brief Egyptian Arabic handoff including the working demo steps and any blocked checks. Stop after P14. Do not begin another phase.
