# P17 - Super Admin operations and feedback

- **Model:** GPT-6.2 Sol (`gpt-6.2-sol`)
- **Reasoning:** High
- **Branch:** `p17-admin`
- **Depends on:** P03, P09, P12, P13, P15, P16
- **Milestone:** 2 · C10

Paste everything below the line into a new Codex thread.

---

Phase P17 of UniHub (C10). Centralize controls for existing services and expose only verified administration features. Follow `AGENTS.md` and applicable local instructions. Work only on P17. Inspect the active branch and preserve existing edits.

## Read first

- `docs/PROGRESS.md` — specifically P03, P09, P12, P13, P15, P16.
- `docs/09-DELIVERY.md` — ticket C10 and the regression cases relevant to this phase.
- `docs/01-PRODUCT.md` — R13
- `docs/05-DATA.md` — Operations
- `docs/06-API.md` — Admin operations
- `docs/07-AI.md` — Evidence boundaries
- `docs/PROGRESS.md` — verify P08 policy and curriculum validation, P12 report submission and P14 privacy boundaries. Review `docs/04-ARCHITECTURE.md` for local service health.

Check the existing contracts and list the files you expect to change briefly. Then implement and test the work in the actual project. If resuming, verify the current diff before repeating any steps.

## Visual scope

Read [docs/10-DESIGN-SYSTEM.md](../docs/10-DESIGN-SYSTEM.md) and inspect [09](../docs/design-references/09-admin.png), [07](../docs/design-references/07-community.png) with the matching HTML/CSS in `docs/design-references/source/` before implementation. Match the admin rail, source preview, review states and approval controls. Extend to existing operational workflows, including moderation. Keep student views and private data separate.
Verify the P1.5 entry in `docs/PROGRESS.md` and reuse its shared components. Follow the visual checks in section 5. The images govern presentation only. Keep all behavior, exclusions and tests below.
Verify the submitted excerpt and report status fit the review panel in both languages. Do not add a conversation browser.

## Build

1. Inventory all registered admin routes and service contracts. Reuse catalog, institution, policy, template, resource, publication and question review workflows. Add missing admin forms and validation without duplicating rules.
2. Build student account management and feedback triage. Only display context submitted with a report and approved aggregate usage. Keep personal grades, notes and conversations out of general administration views.
3. Add versioned agent settings, provider readiness, model versions and measured reports. Show unavailable evidence as pending. Redact configuration secrets. Preserve history when changing grading or template settings.
4. Connect existing moderation and ML review controls. Provide empty and error states for missing upstream modules. Include a clear effect summary for consequential changes.
5. Implement and test academic configuration, feedback triage and service monitoring separately. Give Super Admin versioned controls for prerequisite edges, compulsory choices, term credit limits, grade bands, pass and final minima, rounding, compensation, repeats, improvements and withdrawal rules. Reuse P08 validation, record provenance and effective periods, reject cycles and flag unverified rules.
6. Preview affected records before changing historical calculations. Require a separate deliberate confirmation for any supported recalculation, preserve original revisions and avoid exposing identifiable grades in admin previews. Default policy publication applies prospectively.
7. Connect P12 incorrect-answer reports to triage. Show only submitted context and necessary workflow metadata. Let Super Admin review and resolve a report and let its owner track status. Keep internal notes private and provide no route from a report into a student's conversation.
8. Report API, database, file storage, extraction jobs or worker heartbeat, each trained model and generation independently. Use observed checks, show stale or unavailable signals and redact secrets. Audit C01–C10, both model evaluations and P07 widgets against actual services.

## Tests

- Test every administrative operation with a student and admin session. Check payloads for private fields.
- Change a policy and template, verifying older records and attempts remain reproducible.
- Review a failed job, corrected source and feedback submission. Verify model version, manual override and service-unavailable behavior.
- Publish a changed credit limit and prerequisite. Verify new recommendations use the correct version and old attempts and reports stay reproducible. Reject cycles, invalid policy ranges and student publication attempts.
- Submit a selected answer excerpt as student A, resolve it as Super Admin and check A's receipt. Deny student B. Inspect network responses for surrounding messages, grades, attachments, private notes and secrets.
- Disable services individually in isolated tests, verify status changes and recovery, then rehearse the exam-to-mistake-to-confirmed-task journey before closing milestone 2.

## Not in this phase

Extra application roles, production infrastructure, fabricated usage or private student browsing.

## Done when

- [ ] Capture the in-scope app states with Playwright, compare with the linked targets and fix visual drift. Log exact matches, partial coverage and remaining differences separately from offline reference checks.

- [ ] Super Admin can operate the implemented workflows. Review C01–C10 and both model reports before declaring milestone 2 complete.
- [ ] Record the C01–C10 results, dashboard coverage, independent service readiness, report privacy and both real model evaluation statuses. Carry unresolved checks into P19.
- [ ] Run the documented lint, type checks, tests and build for the affected apps. Record commands and observed results.
- [ ] Append `docs/PROGRESS.md` section P17 with evidence, changed contracts, decisions, deferred work and open questions.
- [ ] When green, make a local commit of this phase's files only if allowed by the repository workflow. Suggested message `P17: super admin operations and feedback`. Otherwise report the pending diff. Never push or merge.

Give a brief Egyptian Arabic handoff including the working demo steps and any blocked checks. Stop after P17. Do not begin another phase.
