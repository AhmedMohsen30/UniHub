# P10 - Mistakes notebook and private course reports

- **Model:** GPT-6.2 Sol (`gpt-6.2-sol`)
- **Reasoning:** High
- **Branch:** `p10-insights`
- **Depends on:** P08, P09
- **Milestone:** 2 · C03

Paste everything below the line into a new Codex thread.

---

Phase P10 of UniHub (C03). Separate official course performance from evidence about practice mistakes. Follow `AGENTS.md` and applicable local instructions. Work only on P10. Inspect the active branch and preserve existing edits.

## Read first

- `docs/PROGRESS.md` — specifically P08, P09.
- `docs/09-DELIVERY.md` — ticket C03 and the regression cases relevant to this phase.
- `docs/01-PRODUCT.md` — R07, R08 and R14
- `docs/02-RULES.md` — C and D
- `docs/05-DATA.md` — Practice and Reports

Check the existing contracts and list the files you expect to change briefly. Then implement and test the work in the actual project. If resuming, verify the current diff before repeating any steps.

## Visual scope

Read [docs/10-DESIGN-SYSTEM.md](../docs/10-DESIGN-SYSTEM.md) and inspect [10](../docs/design-references/10-insights.png), [05](../docs/design-references/05-practice.png) with the matching HTML/CSS in `docs/design-references/source/` before implementation. Match the private trend plot, GPA summary and separate mistake review. Use real history and sparse-data states. Keep official trends independent of practice.
Verify the P1.5 entry in `docs/PROGRESS.md` and reuse its shared components. Follow the visual checks in section 5. The images govern presentation only. Keep all behavior, exclusions and tests below.

## Build

1. Persist incorrect response history with original text, corrected explanation, source and resolution state. Track repeated errors without overwriting past attempts.
2. Add a mistake-only retry using a fixed template and a new attempt ID. Compare two attempts with explicit totals, scopes and differences. Handle shortages honestly.
3. Build private per-course trends, grade-based strengths, alerts, remediation and weekly/monthly summaries from official revisions. Avoid unsupported conclusions for sparse evidence.
4. Show practice recommendations separately with source links and a route back to the notebook. A report is read-only and never changes a study plan.

## Tests

- Retry a mistake correctly and preserve both attempts. Check comparison with unequal denominators.
- Generate a report before and after a perfect quiz and verify unchanged official trends and GPA.
- Test missing history, old sources, duplicate report generation and denied access to another student's reports.

## Not in this phase

Predicted marks, public grades, automatic plan replacement or automatic exams.

## Done when

- [ ] Capture the in-scope app states with Playwright, compare with the linked targets and fix visual drift. Log exact matches, partial coverage and remaining differences separately from offline reference checks.

- [ ] A student can inspect and retry a mistake without changing any official performance metric.
- [ ] Run the documented lint, type checks, tests and build for the affected apps. Record commands and observed results.
- [ ] Append `docs/PROGRESS.md` section P10 with evidence, changed contracts, decisions, deferred work and open questions.
- [ ] When green, make a local commit of this phase's files only if allowed by the repository workflow. Suggested message `P10: mistakes notebook and private course reports`. Otherwise report the pending diff. Never push or merge.

Give a brief Egyptian Arabic handoff including the working demo steps and any blocked checks. Stop after P10. Do not begin another phase.
