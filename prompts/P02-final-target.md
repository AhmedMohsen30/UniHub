# P02 - Grade components and required final score

- **Model:** GPT-6.3 Astra (`gpt-6.3-astra`)
- **Reasoning:** High
- **Branch:** `p02-final-target`
- **Depends on:** P01, P1.5
- **Milestone:** 1 · D03

Paste everything below the line into a new Codex thread.

---

Phase P02 of UniHub (D03). Answer how many marks a student needs on the final using a single deterministic service. Follow `AGENTS.md` and applicable local instructions. Work only on P02. Inspect the active branch and preserve existing edits.

## Read first

- `docs/PROGRESS.md` — specifically P01.
- `docs/09-DELIVERY.md` — ticket D03 and the regression cases relevant to this phase.
- `docs/02-RULES.md` — A and B, grading rules and examples
- `docs/03-UX.md` — Academic recovery
- `docs/05-DATA.md` — MarkComponent and PolicyVersion
- `docs/06-API.md` — Final score example
- `examples/demo.json` — synthetic cases only

Check the existing contracts and list the files you expect to change briefly. Then implement and test the work in the actual project. If resuming, verify the current diff before repeating any steps.

## Visual scope

Read [docs/10-DESIGN-SYSTEM.md](../docs/10-DESIGN-SYSTEM.md) and inspect [02](../docs/design-references/02-grades.png), [01](../docs/design-references/01-dashboard.png) with the matching HTML/CSS in `docs/design-references/source/` before implementation. Match the component rows, target controls, large LTR result, assumptions and calculator link. Cover no target, pending, impossible and Just Pass. Defer planning controls until P11.
Verify the P1.5 entry in `docs/PROGRESS.md` and reuse its shared components. Follow the visual checks in section 5. The images govern presentation only. Keep all behavior, exclusions and tests below.

## Build

1. Store validated component distributions with decimal earned and maximum marks, status, step, minimum and one final. Use revision checks and atomic writes.
2. Implement a pure server function for percentage, mapped grade band and Just Pass. Respect pass thresholds, separate final minima and component hurdles. Find the first valid increment under the saved rounding rule.
3. Distinguish zero, pending, exempt, complete, impossible and unsupported policies. Show missing inputs and shortfalls. Never clamp an impossible grade.
4. Wire editable components and a target selector. Calculate only after a choice. Show assumptions and preserve official marks. Expose the same calculator to future advisors.

## Tests

- Run all eight gradeCases in examples/demo.json including 150-point and fractional cases.
- With 30/40, final 60, pass 50 and minimum final 24, check 85 needs 55, 95 is impossible and Just Pass needs 24.
- Test stale edits, missing vs zero, invalid totals, mandatory hurdle failure, privacy and unchanged marks after a preview.

## Not in this phase

GPA history, predictive grades, AI arithmetic or an unsolicited table of targets.

## Done when

- [ ] Capture the in-scope app states with Playwright, compare with the linked targets and fix visual drift. Log exact matches, partial coverage and remaining differences separately from offline reference checks.

- [ ] The eight examples and three interactive results agree with the deterministic service.
- [ ] Run the documented lint, type checks, tests and build for the affected apps. Record commands and observed results.
- [ ] Append `docs/PROGRESS.md` section P02 with evidence, changed contracts, decisions, deferred work and open questions.
- [ ] When green, make a local commit of this phase's files only if allowed by the repository workflow. Suggested message `P02: grade components and required final score`. Otherwise report the pending diff. Never push or merge.

Give a brief Egyptian Arabic handoff including the working demo steps and any blocked checks. Stop after P02. Do not begin another phase.
