# P18 - Lecture transcripts, concept maps and personalized paths

- **Model:** GPT-6.3 Astra (`gpt-6.3-astra`)
- **Reasoning:** High
- **Branch:** `p18-learning-paths`
- **Depends on:** P10, P12
- **Milestone:** 3 · C11

Paste everything below the line into a new Codex thread.

---

Phase P18 of UniHub (C11). Connect deeper study tools to the same approved resources and private record history. Follow `AGENTS.md` and applicable local instructions. Work only on P18. Inspect the active branch and preserve existing edits.

## Read first

- `docs/PROGRESS.md` — specifically P10, P12.
- `docs/09-DELIVERY.md` — ticket C11 and the regression cases relevant to this phase.
- `docs/01-PRODUCT.md` — R05 and R14
- `docs/05-DATA.md` — Reader and Reports
- `docs/07-AI.md` — Locators and source scope
- `docs/08-ML.md` — Recommendation rules
- `docs/PROGRESS.md` — check P04 usable evidence rules, P08 dated grade revisions, P10 report cutoffs and P11 revision task links.

Check the existing contracts and list the files you expect to change briefly. Then implement and test the work in the actual project. If resuming, verify the current diff before repeating any steps.

## Visual scope

Read [docs/10-DESIGN-SYSTEM.md](../docs/10-DESIGN-SYSTEM.md) and inspect [06](../docs/design-references/06-concept-map.png), [03](../docs/design-references/03-reader.png), [10](../docs/design-references/10-insights.png) with the matching HTML/CSS in `docs/design-references/source/` before implementation. Match the graph, selected concept, source drawer and list alternative. Extend reader and report styles to timestamped transcripts and private timelines. Only prerequisite edges must form an acyclic dependency graph.
Verify the P1.5 entry in `docs/PROGRESS.md` and reuse its shared components. Follow the visual checks in section 5. The images govern presentation only. Keep all behavior, exclusions and tests below.
For revision previews, also inspect [04](../docs/design-references/04-planner.png) and its HTML/CSS. Use the existing confirmation controls.

## Build

1. Ingest permitted recordings or supplied transcripts with start/end times and review state. Split into supported passages, expose time-linked navigation and flag missing or unreliable transcript text.
2. Generate mind maps and a concept graph from reviewed material. Preserve evidence links per node and edge. Reject self-dependencies and cycles in prerequisite paths. Provide a keyboard-accessible list alternative.
3. Rank approved resources with subject, level, language and learning preferences. Explain each recommendation and show a cold-start path. Use mistakes for revision separately from official marks.
4. Build the private academic timeline, ordered learning steps and revision links. Surface chapters and available resource formats with accurate source locators. Connect reader, tutor and report entry points.
5. Record origin, permission, version, language and reviewed time intervals for each recording or transcript. Apply the P04 evidence rules to maps, paths and summaries. Exclude missing, unreliable or withdrawn passages from new recommendations and preserve historical anchors with an unavailable state.
6. Build the timeline from dated academic revisions and issued reports, showing corrections in context. Link practice mistakes to optional revision task previews through P11 while keeping official and practice history distinct.

## Tests

- Jump from a graph node to a PDF page and from a transcript to the expected timestamp. Test a withdrawn version.
- Check missing transcripts, cycles, unknown preferences and empty resource lists.
- Verify a practice retry can inform revision without rewriting a private grade, leaking timeline data or predicting future grades.
- Correct an official result, publish a new transcript and withdraw the original. Verify earlier report values remain reproducible and old links never jump to an unrelated timestamp. Test a second student's access and an explicitly cancelled revision preview.

## Not in this phase

Digital twins, Teach Me Back, graduation countdown or unlabeled automatic mastery predictions.

## Done when

- [ ] Capture the in-scope app states with Playwright, compare with the linked targets and fix visual drift. Log exact matches, partial coverage and remaining differences separately from offline reference checks.

- [ ] A student can verify a recommended learning step and navigate to the exact approved source from the map or timeline.
- [ ] Record which links were verified on permitted material and which only used synthetic fixtures, including exact page and time navigation.
- [ ] Run the documented lint, type checks, tests and build for the affected apps. Record commands and observed results.
- [ ] Append `docs/PROGRESS.md` section P18 with evidence, changed contracts, decisions, deferred work and open questions.
- [ ] When green, make a local commit of this phase's files only if allowed by the repository workflow. Suggested message `P18: lecture transcripts, concept maps and personalized paths`. Otherwise report the pending diff. Never push or merge.

Give a brief Egyptian Arabic handoff including the working demo steps and any blocked checks. Stop after P18. Do not begin another phase.
