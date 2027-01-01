# P15 - Sourced career roadmaps and project mentor

- **Model:** GPT-6.2 Sol (`gpt-6.2-sol`)
- **Reasoning:** High
- **Branch:** `p15-career`
- **Depends on:** P04
- **Milestone:** 2 · C08

Paste everything below the line into a new Codex thread.

---

Phase P15 of UniHub (C08). Turn explicit student skills and curated career resources into a concrete next learning step. Follow `AGENTS.md` and applicable local instructions. Work only on P15. Inspect the active branch and preserve existing edits.

## Read first

- `docs/PROGRESS.md` — specifically P04.
- `docs/09-DELIVERY.md` — ticket C08 and the regression cases relevant to this phase.
- `docs/01-PRODUCT.md` — R12
- `docs/05-DATA.md` — Career entities
- `docs/07-AI.md` — Career advisor and project mentor
- `docs/08-ML.md` — Recommendations before student data exists
- `docs/PROGRESS.md` — in addition to P04, verify P05 confirmation and P12 assistant routing before integrating saves. Verify P11 when proposing calendar changes. If working out of order, record the missing integration and continue independent curation.

Check the existing contracts and list the files you expect to change briefly. Then implement and test the work in the actual project. If resuming, verify the current diff before repeating any steps.

## Visual scope

Read [docs/10-DESIGN-SYSTEM.md](../docs/10-DESIGN-SYSTEM.md) and inspect [08](../docs/design-references/08-career.png), [03](../docs/design-references/03-reader.png) with the matching HTML/CSS in `docs/design-references/source/` before implementation. Match roadmap steps, reported skill states, project brief and mentor entry. Use the shared assistant and real source links.
Verify the P1.5 entry in `docs/PROGRESS.md` and reuse its shared components. Follow the visual checks in section 5. The images govern presentation only. Keep all behavior, exclusions and tests below.

## Build

1. Store reviewed paths, skill requirements, learning resources and project examples with versioned source locations. Allow admins to curate them through existing resource workflows.
2. Collect self-reported skills and interests. Distinguish unknown from missing skills. Compare with documented path requirements and respect prerequisites.
3. Show a roadmap with cited skill gaps, courses, available certificate information and a practical project. Provide a project mentor flow with requirements, milestones and static review suggestions.
4. Connect career and project capabilities to the shared assistant. Keep private selections owned by the student. Use confirmation for any saved project or plan.
5. Record the origin, permission, review state and exact section or page for career requirements, course and certificate details and project examples. Explain a suggested specialization using the student's stated interests and reviewed prerequisites. Mark missing or conflicting evidence clearly.
6. Use the shared assistant and P05 preview for project and plan saves. Show private project details and milestones, revalidate the source on confirmation and use P11 for any separately requested scheduling. Saving a project alone must not create calendar entries.

## Tests

- Select a role and confirm every proposed skill and project links to approved career evidence.
- Test empty skills, missing documentation, withdrawn resources and a conflicting source.
- Ensure community posts cannot ground career recommendations and that saved projects remain private.
- Test a withdrawn source between preview and save, cancellation, simultaneous confirmation from two sessions and a second student trying to open the result. Verify one private project and no unrequested tasks.

## Not in this phase

CV analysis, mock interviews, live labor-market claims and running student code.

## Done when

- [ ] Capture the in-scope app states with Playwright, compare with the linked targets and fix visual drift. Log exact matches, partial coverage and remaining differences separately from offline reference checks.

- [ ] The student can select a path, verify the skill gap and save an evidence-backed project suggestion.
- [ ] Demonstrate a cited specialization recommendation and one replay-safe project save. Identify any evidence gaps or unavailable assistant integrations.
- [ ] Run the documented lint, type checks, tests and build for the affected apps. Record commands and observed results.
- [ ] Append `docs/PROGRESS.md` section P15 with evidence, changed contracts, decisions, deferred work and open questions.
- [ ] When green, make a local commit of this phase's files only if allowed by the repository workflow. Suggested message `P15: sourced career roadmaps and project mentor`. Otherwise report the pending diff. Never push or merge.

Give a brief Egyptian Arabic handoff including the working demo steps and any blocked checks. Stop after P15. Do not begin another phase.
