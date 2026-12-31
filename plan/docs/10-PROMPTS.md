# 10 · Implementation prompts

Use one bounded prompt per task. The prompts assume these documents are available to the coding assistant. Replace paths only to match the existing project. Preserve any existing local instructions.

## Start here · D01

> Read AGENTS.md, README.md and docs/01-PRODUCT.md, 03-UX.md, 04-ARCHITECTURE.md and 09-DELIVERY.md. Inspect existing files, application boundaries, commands and local changes. Implement D01 only in the existing layout. Reuse compatible tooling. Provide the smallest local startup path, repeatable synthetic seed for two students and a Super Admin, a bilingual landing page, local sign-in, role-specific landing screens and persisted theme and language. Keep the shell fixed when switching to Arabic. Verify two seed runs, each login destination, a page refresh and role separation. Do not change Git topology, deploy or push. Report files, exact commands, tests run and missing evidence.

## Catalog and academic target · D02 then D03

> Work on D02 first. Read docs/02-RULES.md, 05-DATA.md and 06-API.md. Implement admin-controlled courses, Other with personal rules, summer term and manual enrollment. Permit empty resources and separate self-study. Verify no student creation or alias mapping. Once D02 passes, implement D03 using one pure decimal function and test all gradeCases in examples/demo.json before connecting the form. Test one other student's access. Show the numeric result and assumptions. Do not generate grades with the LLM.

## Published sources · D04

> Read docs/07-AI.md. Implement D04 for a local text PDF. Use examples/demo.json as a synthetic source for a two-page test fixture. Preserve physical page boundaries and version metadata. Draft, failed and unapproved resources are excluded from student search. Test retry, approval and page navigation. Label simulated documents as team-authored. Document exactly what was tested.

## Grounded chat · D05 then D06

> Implement D05 against the real published page contract, then D06. Separate retrieval, answer generation and durable actions. Use the supplied evidence cases plus an unrelated community file. Test the unsupported state, unavailable provider, page switching, confirmation cancellation, repeated confirmation and owner mismatch. Never present mock output as a live generation. Report live checks separately from fixture tests.

## ML pilot · D07

> Follow docs/08-ML.md. Inventory available labels before fitting. If no reviewed dataset exists, build the data schema, a validation script, a small clearly labeled synthetic smoke test and a review queue. Never claim a smoke test as evaluation. When sufficient reviewed rows exist, compare the baseline and classifier using grouped splits. Save counts, code revision, seed, parameters, genuine metrics and inference examples. Keep academic data and raw user chats out of training.

## Review any ticket

> Review the chosen ticket against docs/09-DELIVERY.md and the requirement IDs in docs/01-PRODUCT.md. Reproduce the path using synthetic records. Report findings with file references and a failing test where possible. Distinguish verified behavior, untested assumptions and gaps. Keep unlabeled demo data, unconfirmed assistant writes, unsupported citations and private grade exposure visible as release blockers for the affected workflow.

## Handoff record

- Ticket and requirement IDs
- Observable behavior completed
- Files, schema and API changes
- Commands actually run and outcomes
- Manual reproduction steps
- Open failures, external dependencies and next unblocked ticket
