# UniHub build phases

21 prompts, one Codex thread per phase. The three milestones and original delivery tickets stay unchanged. Run P00 → P01 → P1.5 → P02 through P19 in order by default. The dependency column names the inputs to verify before a phase. Use only `main`. Review the preceding change and its progress entry on `origin/main` before starting another phase.

P1.5 applies the [design system](10-DESIGN-SYSTEM.md) to the existing P00/P01 screens. Every later UI phase reuses that foundation and compares its own screens to the [original references](design-references/README.md). A model-only phase retains its existing dependencies. Installing the references does not complete P1.5.

## Model suggestions

- **GPT-6.2 Sol** for routine features and well-defined integration work. Use Medium for bounded screens and High when several contracts interact.
- **GPT-6.3 Astra** for grading invariants, source grounding, multi-step AI/ML work, timers, scheduling and the final review. Use High if available.
- If a model is unavailable, choose the available coding model with the closest reasoning level. The model settings are recommendations for Codex, independent of the app's generation provider. [OpenAI model selection](https://developers.openai.com/api/docs/guides/model-selection).

## Milestone 1 · First discussion

| Phase | Ticket | Scope | Model | Effort | Depends on | Prompt |
|---|---|---|---|---|---|---|
| P00 | D01 | Local scaffold, sign-in and bilingual shell | GPT-6.2 Sol | Medium | Kit | [P00-foundation.md](../prompts/P00-foundation.md) |
| P01 | D02 | Catalog, student profile and enrollment | GPT-6.2 Sol | High | P00 | [P01-catalog.md](../prompts/P01-catalog.md) |
| P1.5 | Between D02 and D03 | Shared web styling and visual checks | GPT-6.2 Sol | High | P00, P01 | [P01.5-design-system.md](../prompts/P01.5-design-system.md) |
| P02 | D03 | Grade components and required final score | GPT-6.3 Astra | High | P01, P1.5 | [P02-final-target.md](../prompts/P02-final-target.md) |
| P03 | D04 | Reviewed library and versioned PDF reader | GPT-6.2 Sol | High | P01, P1.5 | [P03-library.md](../prompts/P03-library.md) |
| P04 | D05 | Grounded assistant and source navigation | GPT-6.3 Astra | High | P03 | [P04-rag-chat.md](../prompts/P04-rag-chat.md) |
| P05 | D06 | Confirmed actions and private notes | GPT-6.2 Sol | High | P04 | [P05-note-actions.md](../prompts/P05-note-actions.md) |
| P06 | D07 | Intent classifier and reproducible pilot | GPT-6.3 Astra | High | P00 | [P06-intent-model.md](../prompts/P06-intent-model.md) |
| P07 | D08 | Personal dashboard and first discussion rehearsal | GPT-6.2 Sol | Medium | P02, P05 | [P07-dashboard.md](../prompts/P07-dashboard.md) |

Gate · Demonstrate the required score, graded edge cases, cited answer and saved note. Show the real status of the intent pilot separately. P07 can be implemented before pilot data is available. Keep the missing D07 evidence visible.

## Milestone 2 · Core implementation

| Phase | Ticket | Scope | Model | Effort | Depends on | Prompt |
|---|---|---|---|---|---|---|
| P08 | C01 | Academic history, GPA and what-if calculations | GPT-6.3 Astra | High | P02 | [P08-gpa-history.md](../prompts/P08-gpa-history.md) |
| P09 | C02 | Fixed-template quizzes and exam attempts | GPT-6.3 Astra | High | P03 | [P09-assessments.md](../prompts/P09-assessments.md) |
| P10 | C03 | Mistakes notebook and private course reports | GPT-6.2 Sol | High | P08, P09 | [P10-insights.md](../prompts/P10-insights.md) |
| P11 | C04 | Calendar, tasks, time tracking and recovery | GPT-6.3 Astra | High | P05 | [P11-planner.md](../prompts/P11-planner.md) |
| P12 | C05 | Unified assistant, study tools and rescue mode | GPT-6.3 Astra | High | P04, P06, P08, P09, P10, P11 | [P12-study-tools.md](../prompts/P12-study-tools.md) |
| P13 | C06 | Single community feed and moderation | GPT-6.2 Sol | High | P00 | [P13-community.md](../prompts/P13-community.md) |
| P14 | C07 | Task streaks, challenges and university ranking | GPT-6.2 Sol | Medium | P11 | [P14-motivation.md](../prompts/P14-motivation.md) |
| P15 | C08 | Sourced career roadmaps and project mentor | GPT-6.2 Sol | High | P04 | [P15-career.md](../prompts/P15-career.md) |
| P16 | C09 | Question difficulty training and review | GPT-6.3 Astra | High | P09 | [P16-difficulty-model.md](../prompts/P16-difficulty-model.md) |
| P17 | C10 | Super Admin operations and feedback | GPT-6.2 Sol | High | P03, P09, P12, P13, P15, P16 | [P17-admin.md](../prompts/P17-admin.md) |

Gate · Inspect all C01–C10 outcomes, test a quiz-to-task journey and show two trained model evaluations. A passing admin console does not establish the rest of the milestone.

## Milestone 3 · Integration and final submission

| Phase | Ticket | Scope | Model | Effort | Depends on | Prompt |
|---|---|---|---|---|---|---|
| P18 | C11 | Lecture transcripts, concept maps and personalized paths | GPT-6.3 Astra | High | P10, P12 | [P18-learning-paths.md](../prompts/P18-learning-paths.md) |
| P19 | C12 | Full-system verification and graduation demo | GPT-6.3 Astra | High | P00–P18 including P1.5 | [P19-final-review.md](../prompts/P19-final-review.md) |

Gate · Rehearse a clean local start, full assessment matrix and fallback with generation offline. List gaps and do not claim untested features.

## How to run a phase

1. Agree who owns the phase before starting. Check `git status -sb`. Preserve any local work. From a clean working tree run `git switch main` and `git pull --ff-only origin main`. If the histories diverge, review the commits together before continuing.
2. Check [progress](PROGRESS.md) and the actual code for completed work and prerequisites. Use one local Codex thread per phase on `main`. Follow [AGENTS.md](../AGENTS.md) and the [local Git setup](../README.md#git-main).
3. Paste everything after the horizontal divider in the selected prompt. Alternatively ask Codex to read the named file and execute that phase only.
4. Inspect the diff, verify the tests and try the demo. Update the progress log last. When checks pass, commit only verified changes on `main` and run `git push origin main`. If a teammate pushed first, reconcile the changes and rerun affected checks. Never force-push.
5. Resume an interruption on `main` using the text below. Replace Pxx with the actual ID.

```text
Continue UniHub phase Pxx only. Read docs/PROGRESS.md and prompts/Pxx-*.md, verify you are on main, inspect the diff, verify incomplete checks, and finish the remaining work. Record actual evidence and stop after Pxx.
```

## Context budget

Use the specific sections listed in each prompt. Read remaining sections only to resolve a dependency or conflict. Put lasting decisions in [PROGRESS.md](PROGRESS.md). Keep large logs and unrelated code out of the chat.
