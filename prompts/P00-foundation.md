# P00 - Local scaffold, sign-in and bilingual shell

- **Model:** GPT-6.2 Sol (`gpt-6.2-sol`)
- **Reasoning:** Medium
- **Branch:** `p00-foundation`
- **Depends on:** UniHub kit available in the current workspace
- **Milestone:** 1 · D01

Paste everything below the line into a new Codex thread.

---

Phase P00 of UniHub (D01). Establish a repeatable local starting point with distinct student and Super Admin paths. Follow `AGENTS.md` and applicable local instructions. Work only on P00. Inspect the active branch and preserve existing edits.

## Read first

- `docs/PROGRESS.md` — check for earlier setup decisions and inspect the existing workspace.
- `docs/09-DELIVERY.md` — ticket D01 and the regression cases relevant to this phase.
- `docs/01-PRODUCT.md` — R01, R16
- `docs/03-UX.md` — Identity proposal and interaction details
- `docs/04-ARCHITECTURE.md` — Local operating contract
- `docs/05-DATA.md` — User and StudentProfile
- `docs/06-API.md` — Sessions and dashboard

Check the existing contracts and list the files you expect to change briefly. Then implement and test the work in the actual project. If resuming, verify the current diff before repeating any steps.

## Build

1. Inspect current apps, migrations, package managers and commands. Preserve their layout. For missing layers prefer React, Vite and TypeScript, FastAPI, SQLAlchemy, Alembic and isolated PostgreSQL storage.
2. Add safe example configuration and separate development and test settings. Expose API and DB health. Provide repeatable migrations and synthetic seed for two students and one Super Admin without replacing existing records.
3. Implement local student registration, sign-in, current session and logout. Reject privileged self-registration. Check access in the API. Give each role its own home.
4. Build a landing page and collapsible shell with navy and teal tokens, persisted Arabic and English preferences and light and dark themes. Keep navigation fixed and give Arabic content natural direction. Use honest empty states.
5. Provide reproducible startup, lint, type-check, test and web build commands. Record actual paths, package managers and versions in the progress log.

## Tests

- Seed twice and verify the same accounts with existing data intact.
- Test both login destinations, logout, invalid credentials, student access to admin operations and unavailable DB behavior.
- Verify independent preferences after refresh, keyboard navigation, mixed-language labels and narrow layout.

## Not in this phase

Catalog, grades, library, AI, deployment and changing the Git layout.

## Done when

- [ ] Another developer can start the local stack, run the seed twice and sign into both role homes using documented commands.
- [ ] Document and run the real install, migration, seed, startup, lint, type-check, test and build commands for this workspace.
- [ ] Append `docs/PROGRESS.md` section P00 with evidence, changed contracts, decisions, deferred work and open questions.
- [ ] When green, make a local commit of this phase's files only if allowed by the repository workflow. Suggested message `P00: local scaffold, sign-in and bilingual shell`. Otherwise report the pending diff. Never push or merge.

Give a brief Egyptian Arabic handoff including the working demo steps and any blocked checks. Stop after P00. Do not begin another phase.
