# 09 · Backlog, acceptance and demonstration

Use tickets as independent work units. No dates, owners or formal completion percentages are assumed. Each row is a user story with an observable exit test. Log actual commands, results and evidence per ticket. The first discussion demonstrates a working path through the product.

## First discussion

| Ticket | Requirement and story | Depends on | Acceptance |
|---|---|---|---|
| D01 | R01, R16 · As a student I can enter the local app | Existing workspace inventory | Repeatable seed, landing, student sign-in to dashboard, admin sign-in to admin area, language and theme persist |
| D02 | R02, R03, R13 · As admin I can publish a course without files | D01 | Student selects it in a summer term using Other and personal rules. Student cannot create or remap a course |
| D03 | R04 · As a student I can calculate a target and Just Pass | D02 | All numeric examples in the rules and fixture pass. No automatic target table. Private records cannot be read by a second student |
| D04 | R05, R13 · As admin I can review a paginated file | D02 | Draft invisible. Published text linked to the correct version and physical page. Failed extraction is visible and retryable |
| D05 | R05, R06 · As a reader I can ask about this page | D04 | A supported question opens its source. Unsupported question declines. No provider shows labeled search results. Switching views retains the conversation |
| D06 | R06, R14 · As a reader I can save a supported answer | D05 | Preview, cancel and duplicate-confirm cases produce zero, zero and one saved note respectively |
| D07 | R15 · As a reviewer I can reproduce an intent pilot | Labeled intent sample | Run a reproducible training job, document split counts and scores, show one held-out prediction and one uncertain query |
| D08 | R01, R04, R16 · As a student I can resume my work | D03, D06 | Reorder or hide a widget, refresh, open the saved note and return to its page. No data from another student |

**Critical order.** Start D01 and collect approved source material and labels immediately. D03 and D04 can proceed independently after D02. D07 can start when labeled data exists. If scope tightens, demonstrate D01–D06, report partial pilot status and defer widget polish transparently.

## Remaining core work

| Ticket | Story | Depends on | Acceptance |
|---|---|---|---|
| C01 | R03, R04, R08 · Review weighted GPA and history | D03 | Official-only credits, retakes, eligibility, target average, what-if isolation and archived policy test pass |
| C02 | R07 · Practice using published templates | D04 | Multi-source exam, every requested format, fixed difficulty, practice resume, simulation timeout, partial marks, static code feedback and PDF export |
| C03 | R08, R14 · Revise errors and inspect trends | C01, C02 | Compare two attempts, generate mistake-only retry, open evidence, view official course report unaffected by practice |
| C04 | R09 · Schedule around commitments | D06 | Optional plan, calendar, time logging, drag/keyboard edit, rest days, reminders, Pomodoro and explicit missed-task recovery |
| C05 | R06, R14 · Learn across materials | D05, C04 | Conversation search and deletion, temporary attachments, speech input, highlighting, task/card conversion, spaced review and rescue mode |
| C06 | R10, R13 · Participate in the single community | D01 | Post, reply, react, tag, search, follow, bookmark and attach. Admin moderates. No direct message route, grade leakage or attachment indexing |
| C07 | R11 · See meaningful progress | C04 | One task counted once, daily streak, badges and challenge. Leaderboard scoped to university. Other is handled separately |
| C08 | R12 · Choose a career step | D05 | Curated gap analysis returns a sourced course and project with missing skills. No CV processing |
| C09 | R15, R07 · Review suggested question levels | C02, reviewed labels | Second trained artifact, evaluation and inference. Reviewer override persists. Live exam difficulty does not change |
| C10 | R13 · Operate the platform | D04, C02 | Admin can manage catalog, policies, AI settings, question bank, users, aggregate usage, model versions and submitted feedback |
| C11 | R05, R14 · Navigate deeper study tools | C03, C05 | Transcript with timestamps, linked map and knowledge graph, personalized resource suggestions, path and academic timeline |
| C12 | R01–R16 · Rehearse final demonstration | Core tickets | Clean start, bilingual walkthrough, verified scope matrix, two training reports, local fallback and documented gaps |

## Regression cases

| ID | Setup and action | Required result |
|---|---|---|
| T01 | 30/40, final 60, choose 85%, then 95% | 55, then impossible. Neither request changes marks |
| T02 | Passing threshold 50 with final minimum 24 | Just Pass returns 24. Unknown coursework returns pending |
| T03 | Add self-study and score 100 in a quiz | Official GPA and official reports unchanged |
| T04 | Change university after an older term | Historical grade bands remain intact |
| T05 | Ask a question supported only by a social attachment | No academic answer or social citation |
| T06 | Reprocess the file and open an older citation | Correct approved version or unavailable message, never an unrelated page |
| T07 | Confirm the same note proposal twice, then another student's preview | One note for the owner. Other student denied |
| T08 | Request 180 minutes with only 135 available | 45 minutes unallocated. No silent overtime or automatic plan replacement |
| T09 | Leave timed simulation and return after expiry | One final submission. Practice pause retains remaining time |
| T10 | Open a profile, leaderboard, feed and search from another account | No grade, GPA, email, private task, note or conversation payload |
| T11 | Toggle Arabic in dark mode on a narrow display | Sidebar stays in place. Arabic, formulas and mixed terms are legible |
| T12 | Disconnect generation service | Official calculator, reader and indexed search work. Generated answers explicitly unavailable |
| T13 | Reopen and complete a task again | Count and streak do not double. A different university cannot see the ranking |
| T14 | Publish a template with insufficient reviewed questions | Explicit shortage. No duplicate padding or student-selected changes |
| T15 | Review training manifests and test groups | Distinct targets, no shared paraphrase families across splits, real measurements |

## Five-minute rehearsal

For all three live targets use the same additive policy, total 100, earned 30, final maximum 60, pass 50 and final minimum 24. The expected sequence is 55, impossible, 24.

| Time | Presenter action | What the audience can verify |
|---|---|---|
| 0:00–0:45 | Open a synthetic student's dashboard and OS course | Existing enrollment, official components and no automatic target |
| 0:45–1:40 | Choose 85%, 95%, then Just Pass | The formula, impossible state and mandatory minimum |
| 1:40–2:45 | Open the approved two-page demo and ask about circular wait | A matching statement and page 2 link |
| 2:45–3:25 | Ask for unsupported content and then save the supported answer | Abstention, preview and exactly one saved note |
| 3:25–4:15 | Show original source and review state from the admin view | The origin and publication boundary |
| 4:15–5:00 | Show the actual pilot report and pending work | Distinction between training, retrieval and generation |

Before presenting, run the local path twice from a clean seed and test with the provider unavailable. Clearly label synthetic sources and any recorded evidence. Use a real approved source for any claim of university content coverage.
