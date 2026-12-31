# P19 - Full-system verification and graduation demo

- **Model:** GPT-6.3 Astra (`gpt-6.3-astra`)
- **Reasoning:** High
- **Branch:** `p19-final-review`
- **Depends on:** P00–P18 including P1.5
- **Milestone:** 3 · C12

Paste everything below the line into a new Codex thread.

---

Phase P19 of UniHub (C12). Review UniHub as an independent evaluator. Verify what actually works and correct reproducible gaps within scope. Follow `AGENTS.md` and applicable local instructions. Work only on P19. Inspect the active branch and preserve existing edits.

## Read first

- `docs/PROGRESS.md` — all prior sections, deferred work and open questions.
- `docs/09-DELIVERY.md` — ticket C12 and the regression cases relevant to this phase.
- `docs/01-PRODUCT.md` — R01–R16 and hard exclusions
- `docs/04-ARCHITECTURE.md` — Local operating contract
- `docs/08-ML.md` — Reproducibility for both models
- `docs/09-DELIVERY.md` — T01–T15 and five-minute rehearsal
- `examples/demo.json` — synthetic cases only

Check the existing contracts and list the files you expect to change briefly. Then implement and test the work in the actual project. If resuming, verify the current diff before repeating any steps.

## Visual scope

Read [docs/10-DESIGN-SYSTEM.md](../docs/10-DESIGN-SYSTEM.md) and inspect [01](../docs/design-references/01-dashboard.png), [02](../docs/design-references/02-grades.png), [03](../docs/design-references/03-reader.png), [04](../docs/design-references/04-planner.png), [05](../docs/design-references/05-practice.png), [06](../docs/design-references/06-concept-map.png), [07](../docs/design-references/07-community.png), [08](../docs/design-references/08-career.png), [09](../docs/design-references/09-admin.png), [10](../docs/design-references/10-insights.png), [11](../docs/design-references/11-mobile-dashboard.png), [12](../docs/design-references/12-mobile-note.png) with the matching HTML/CSS in `docs/design-references/source/` before implementation. Audit all twelve corresponding app states, including desktop, mobile and both roles. Report per-image match, differences and blockers. Keep live, fixture and artwork evidence separate.
Verify the P1.5 entry in `docs/PROGRESS.md` and reuse its shared components. Follow the visual checks in section 5. The images govern presentation only. Keep all behavior, exclusions and tests below.

## Build

1. Read all previous phase reports and deferred items. Map R01–R16 to user actions and evidence. Run the documented startup from an isolated clean copy and disposable database, including two seed runs. Preserve developer data.
2. Run T01–T15 and add regression tests for confirmed defects. Exercise student A, student B and Super Admin through the grade-to-source and exam-to-task journeys. Test concurrency, expiry, privacy, stale citations and unavailable services.
3. Check keyboard navigation, focus, contrast, narrow screens, both themes, Arabic and English, and mixed formulas. Measure representative local performance and fix reproducible bottlenecks without speculative rewrites.
4. Verify both model manifests, training commands, grouped splits, artifact reload, real measurements and known limitations. Reproduce inference and retrain when approved data is available. Report missing prerequisites directly.
5. Update local setup instructions, evidence matrix, two model reports, known issues, five-minute Egyptian Arabic demonstration and fallback steps. Never present a mock, recording or fixture as live university coverage.

## Tests

- Run the entire available suite and web build. Record pass, fail, blocked and untested counts with commands and revisions.
- Disable generation in test configuration, check calculator, reader and search, and restore the test configuration.
- Rehearse from a clean local start and validate links, source versions, actual model evidence and every reported fix.

## Not in this phase

Production deployment, release pushes, resets of existing environments or unrelated new features.

## Done when

- [ ] Capture the in-scope app states with Playwright, compare with the linked targets and fix visual drift. Log exact matches, partial coverage and remaining differences separately from offline reference checks.

- [ ] The final evidence report records all T01–T15 outcomes and any release blockers. Only declare readiness when verified.
- [ ] Run the full lint, type-check, test and build commands and record actual results for each app.
- [ ] Append `docs/PROGRESS.md` section P19 with evidence, changed contracts, decisions, deferred work and open questions.
- [ ] When green, make a local commit of this phase's files only if allowed by the repository workflow. Suggested message `P19: full-system verification and graduation demo`. Otherwise report the pending diff. Never push or merge.

Give a brief Egyptian Arabic handoff including the working demo steps and any blocked checks. Stop after P19. Do not begin another phase.
