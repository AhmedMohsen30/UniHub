# P08 - Academic history, GPA and what-if calculations

- **Model:** GPT-6.3 Astra (`gpt-6.3-astra`)
- **Reasoning:** High
- **Branch:** `p08-gpa-history`
- **Depends on:** P02
- **Milestone:** 2 · C01

Paste everything below the line into a new Codex thread.

---

Phase P08 of UniHub (C01). Compute credible GPA scenarios while preserving every academic attempt. Follow `AGENTS.md` and applicable local instructions. Work only on P08. Inspect the active branch and preserve existing edits.

## Read first

- `docs/PROGRESS.md` — specifically P02.
- `docs/09-DELIVERY.md` — ticket C01 and the regression cases relevant to this phase.
- `docs/02-RULES.md` — A and C, repeat policy and weighted GPA
- `docs/05-DATA.md` — Term, OpeningBalance and PolicyVersion
- `docs/06-API.md` — GPA and scenario endpoints
- `docs/06-API.md` — P01 and P02 enrollment, policy snapshot and mark replacement contracts. Verify the P07 widget interface before dashboard integration.

Check the existing contracts and list the files you expect to change briefly. Then implement and test the work in the actual project. If resuming, verify the current diff before repeating any steps.

## Visual scope

Read [docs/10-DESIGN-SYSTEM.md](../docs/10-DESIGN-SYSTEM.md) and inspect [10](../docs/design-references/10-insights.png), [02](../docs/design-references/02-grades.png), [01](../docs/design-references/01-dashboard.png) with the matching HTML/CSS in `docs/design-references/source/` before implementation. Use the GPA card and academic form hierarchy for history and what-if views. Distinguish estimates and official totals. Defer trends to P10.
Verify the P1.5 entry in `docs/PROGRESS.md` and reuse its shared components. Follow the visual checks in section 5. The images govern presentation only. Keep all behavior, exclusions and tests below.
For the GPA widget, also inspect [11](../docs/design-references/11-mobile-dashboard.png) and its HTML/CSS. Check missing and estimated balances at narrow widths.

## Build

1. Add dated opening balances, prior terms and counted-attempt selection by explicit university policy. Avoid overlap and preserve old policy versions after a transfer.
2. Use decimal grade bands, credit weighting and explicit rules for withdrawals, repeats and improvement. Exclude self-study, practice scores and pending attempts where policy requires. Surface missing rules or incompatible scales.
3. Implement current GPA, target future average and what-if previews in the academic service. Re-evaluate the counted set for replacement attempts. Label estimates from rounded historical balances.
4. Build the history and scenario views. Show included and excluded attempts with reasons. Add prerequisite and permitted credit guidance, respecting compulsory choices within credit hours.
5. Define how an owner records or corrects an official result and its status, including when only a historical grade is known. Keep calculated outcomes, recorded university results and scenarios distinct. Explain conflicts and apply the documented policy for hurdles, compensation, rounding and failed credits. Flag unresolved conflicts for review before counting them.
6. Order retakes by the applicable academic period, including summer and backfilled history. Registration order alone cannot identify the latest academic attempt. Document how ties and missing dates affect eligibility.
7. Keep dated, owner-scoped revisions of official components, outcomes and policy references for P10 and P18. Capture the previous state before replacement in the same transaction. Mark unavailable history explicitly and require a preview before any deliberate historical recalculation.
8. Use versioned prerequisite, required-course and credit-limit rules with provenance. Document the validation and publication contract for P17. Distinguish verified policies, personal rules and demo data. Connect the P07 GPA widget to counted results with reasons and estimate labels.

## Tests

- Three credits at 4.0 and two at 3.0 yield 3.60. With five additional credits a 3.70 target needs 3.80.
- Test zero denominator, repeated credit, incompatible scales, boundary thresholds, mandatory courses and a prior institution.
- Verify scenarios never write earned marks. A 100% practice score and a self-study enrollment leave GPA unchanged.
- With demo coursework 30 and final 23, verify the 53-point D band fails the 24-point hurdle. Do not grant passing points from the band alone. Test an official correction, unknown compensation and policy-specific failure treatment.
- Enter the newer term first, then backfill an older one. Verify latest, highest and all policies, a transfer, a missing prerequisite and a credit cap. Editing marks must preserve the prior revision and refresh the owner's GPA widget without changing a saved goal.

## Not in this phase

Prediction of final grades, peer rankings or a graduation countdown.

## Done when

- [ ] Capture the in-scope app states with Playwright, compare with the linked targets and fix visual drift. Log exact matches, partial coverage and remaining differences separately from offline reference checks.

- [ ] GPA, credits and target scenarios reconcile to the same auditable counted attempts.
- [ ] Reconcile known outcomes against each available policy source. Record missing institutional rules, the official-result decision, the revision history and P17 inputs.
- [ ] Run the documented lint, type checks, tests and build for the affected apps. Record commands and observed results.
- [ ] Append `docs/PROGRESS.md` section P08 with evidence, changed contracts, decisions, deferred work and open questions.
- [ ] When green, make a local commit of this phase's files only if allowed by the repository workflow. Suggested message `P08: academic history, gpa and what-if calculations`. Otherwise report the pending diff. Never push or merge.

Give a brief Egyptian Arabic handoff including the working demo steps and any blocked checks. Stop after P08. Do not begin another phase.
