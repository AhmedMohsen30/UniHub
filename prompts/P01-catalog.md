# P01 - Catalog, student profile and enrollment

- **Model:** GPT-6.2 Sol (`gpt-6.2-sol`)
- **Reasoning:** High
- **Branch:** `p01-catalog`
- **Depends on:** P00
- **Milestone:** 1 · D02

Paste everything below the line into a new Codex thread.

---

Phase P01 of UniHub (D02). Allow enrollment even while the library is being collected. Follow `AGENTS.md` and applicable local instructions. Work only on P01. Inspect the active branch and preserve existing edits.

## Read first

- `docs/PROGRESS.md` — specifically P00.
- `docs/09-DELIVERY.md` — ticket D02 and the regression cases relevant to this phase.
- `docs/01-PRODUCT.md` — R01–R03 and R13
- `docs/02-RULES.md` — A. Academic records
- `docs/05-DATA.md` — Academic core
- `docs/06-API.md` — Profile, courses, terms and enrollments

Check the existing contracts and list the files you expect to change briefly. Then implement and test the work in the actual project. If resuming, verify the current diff before repeating any steps.

## Visual scope

Read [docs/10-DESIGN-SYSTEM.md](../docs/10-DESIGN-SYSTEM.md) and inspect [02](../docs/design-references/02-grades.png), [09](../docs/design-references/09-admin.png), [11](../docs/design-references/11-mobile-dashboard.png) with the matching HTML/CSS in `docs/design-references/source/` before implementation. Use the form spacing and student/admin shell for onboarding, course selection and catalog editing. Keep all existing form fields, term controls and validation. Leave the shared redesign to P1.5.
Follow the visual checks in section 5. The images govern presentation only. Keep all behavior, exclusions and tests below.

## Build

1. Add university, faculty, department, course and policy versions. Give Super Admin create, edit and archive controls for catalog courses. Allow zero resources.
2. Implement terms for fall, spring and summer. Persist student, catalog course, term, attempt, credit hours and grading policy snapshot. Prevent duplicate attempts on retries.
3. Build onboarding with university or Other and private grading rules, year, department, term, opening history and goals. Changing institution preserves historical terms.
4. Build a searchable course selector supporting cross-specialty choices, mandatory or elective status, and official vs self-study. Prohibit student creation, aliases and changes to the official university catalog by students.
5. Document response IDs and revisions. Seed an Operating Systems course for the demo.

## Tests

- Select an empty admin course in a summer term under Other. Refresh and verify ownership.
- Reject catalog changes by students, invalid credits, duplicate attempts and another student's enrollment IDs.
- Change university and verify prior policy and grades stay stable. Self-study contributes no credits.

## Not in this phase

Target calculations, GPA scenarios, full admin console or resource processing.

## Done when

- [ ] Capture the in-scope app states with Playwright, compare with the linked targets and fix visual drift. Log exact matches, partial coverage and remaining differences separately from offline reference checks.

- [ ] An admin adds a course and a student enrolls from the official list without duplicating it.
- [ ] Run the documented lint, type checks, tests and build for the affected apps. Record commands and observed results.
- [ ] Append `docs/PROGRESS.md` section P01 with evidence, changed contracts, decisions, deferred work and open questions.
- [ ] When green, make a local commit of this phase's files only if allowed by the repository workflow. Suggested message `P01: catalog, student profile and enrollment`. Otherwise report the pending diff. Never push or merge.

Give a brief Egyptian Arabic handoff including the working demo steps and any blocked checks. Stop after P01. Do not begin another phase.
