# 06 · Proposed HTTP interface

Use the project's current routing convention when present. Examples assume JSON under `/api/v1`. Server resolves the current user from local sign-in. IDs in request bodies never grant access. Send decimals as strings. Use 201 for creation, 202 for queued work, 403 for wrong role, 404 for unknown or out-of-scope private objects, 409 for stale state and 422 for validation. A valid but impossible target is a 200 domain result.

## First discussion

| Method and path | Input | Result |
|---|---|---|
| POST /sessions, GET /me | Local account, then current session | Role and own profile |
| PATCH /me, GET /me/dashboard, PUT /me/dashboard | Allowed profile fields or revision-checked widget preferences | Profile, private dashboard data or saved layout |
| GET /courses, POST /admin/courses | Filter or admin course definition | Catalog including courses with zero resources |
| POST /me/terms, POST /me/enrollments | Year and season, then term, course, kind, credits and policy | New term or attempt |
| PUT /me/enrollments/{id}/marks | Expected revision and complete component distribution | Validated revision, all or nothing |
| POST /me/enrollments/{id}/target | Target kind, value if needed, revision | Deterministic preview without writing marks |
| PUT, DELETE /me/enrollments/{id}/target | Explicit choice or clear, with the enrollment revision | Marks sheet with the updated saved course target |
| GET /me/gpa, POST /me/gpa/scenarios | Selected history or hypothetical attempts | Counted credits, points, GPA and reasons |
| POST /admin/resources | Course, source metadata and file or URL | Draft with processing job ID |
| GET /admin/jobs/{id}, POST /admin/resources/{id}/publish | Job or reviewed draft version | Status or published version |
| GET /resources, GET /resources/{id}/versions/{v}/pages/{n} | Filters or locator | Approved results or exact page |
| POST /conversations, POST /conversations/{id}/messages | Title, then user text and context | Saved message, state, answer and locators |
| POST /actions, POST /actions/{id}/confirm, POST /actions/{id}/cancel | Action and source message, then preview ID and revision | Preview, one durable action or cancellation |
| GET /me/notes | Private query | Owner notes and citations |

### P01 implemented contracts

All routes below use the existing session cookie. `GET /me` retains the P00 account shape.
Academic IDs are integer primary keys, local to each entity. Revisions start at 1.
Send decimal values as strings, including percentages. Unknown input fields are rejected.

| Route | Request and response |
|---|---|
| GET /catalog | Active departments. Each row has department `id, name`, `faculty_id, faculty, university_id, university` and latest institutional `policy` with `id, version, rules` or null. Personal versions are private. |
| GET /courses?q= | Optional title/code substring. Rows include `id, revision, code, title, department_id, credits, archived, resource_count`. Students see active courses only. P01 has zero resources. |
| POST /admin/courses | Super Admin sends `code, title, department_id, credits`. Returns the published row (201). Positive credits have at most two fractional digits. Uppercase code is unique within department including archived records. |
| PATCH /admin/courses/{id} · POST /admin/courses/{id}/archive | Edit sends the full definition and `expected_revision`. Archive sends only `expected_revision`. Each returns the row with incremented revision. Stale or archived writes return 409. |
| GET /me/academics · PATCH /me | Student reads null before onboarding. PATCH saves the complete academic profile and creates or selects a term atomically. Send `expected_revision` (0 initially), term fields below, `year` of study, `department_id` or private `other_department`, optional `target_gpa`. First save may include `opening_credits, opening_gpa, opening_points` before the opening term. Reported GPA is an estimate. Exact quality points are independent. Returns profile `id, student_id, revision, current_term_id, opening_term_id` and profile fields. Read institution from the current term. |
| GET /me/terms · POST /me/terms | POST creates a term without switching profile (201). Send `academic_year` (start year), `season` (fall, spring, summer), `university_id` (null for Other) and `personal_rules` only for Other. Response and list rows include `id, revision, academic_year, season, university_id, policy_id, version, rules`. Institution and policy are fixed for each owner/year/season. A repeated POST, overlapping opening history or changing rules on an existing term returns 409. |
| GET /me/enrollments · GET /me/enrollments/{id} · POST /me/enrollments | Send `term_id, course_id, course_revision, kind, requirement, credits`. Kind is `official` with catalog credits or `self_study` with zero. Requirement is `mandatory` or `elective`. POST returns the row (201). Rows include submitted fields plus `id, revision, student_id, code, title, attempt, policy_id, policy_snapshot, official_grade`. Snapshot contains `version, rules`. Grade starts null and cannot be submitted here. The server numbers attempts by owner/course/kind in registration order. One registration per owner/course/term. Retries and stale courses return 409. Foreign term or enrollment IDs return 404. |

Policy versions count independently per institution or personal owner. A new term uses the
latest institutional policy or reuses unchanged personal rules. The following example uses
inclusive lower bounds through the next band (exclusive), with the top band including 100%.
Pass and zero must be distinct band boundaries. The final minimum is a percentage of the
final exam. Repeat accepts `latest`, `highest` or `all`. Rounding accepts `none` or `half_up`.

```json
{
  "scale": "4", "pass_percent": "50", "final_min_percent": "0",
  "repeat": "latest", "rounding": "none",
  "bands": [
    {"minimum": "0", "label": "F", "points": "0"},
    {"minimum": "50", "label": "P", "points": "4"}
  ]
}
```

### Final score example

POST /me/enrollments/e1/target

```json
{"kind":"percent","value":"85","revision":3}
```

```json
{"status":"attainable","earned":"30","requiredFinal":"55","finalMax":"60","targetPoints":"85","policyVersion":"demo-v1","revision":3}
```

For `just_pass` omit value. Other results include `pending` with missing component IDs, `impossible` with a reason and `complete` with actual outcome. No target is calculated by default.

### P02 implemented contracts

Use an integer enrollment ID under `/me/enrollments/{id}`. The student must own the
official enrollment. Foreign IDs return 404, other roles 403, self-study 422. Reads
and previews share the enrollment revision with writes. Stale requests return 409.

- `GET /marks` returns `enrollment, season, revision, total, components, summary`.
  The empty sheet has a null total. The summary includes coursework, pass and exam
  limits, rounding, passing band labels and any unresolved component IDs. A ready
  sheet has no calculated target.
- `PUT /marks` replaces the entire distribution and returns the new sheet. Send
  `expected_revision`, the declared `total` and 1–100 components, with exactly one
  final. Each component has `name, maximum, earned, state, step, minimum, is_final`.
  The minimum defaults to zero. Send decimal strings with up to eight integer and
  four fractional digits. Maximum and graded marks must align to the step.
  `graded` requires a mark, including zero. Use null for `pending` or `exempt`.
  Component IDs belong to a revision. Omit them on replacement.
- `POST /target` accepts the example above or a band label such as
  `{"kind":"band","value":"A","revision":2}` or `{"kind":"just_pass","revision":2}`.
  The actual `policyVersion` is the snapshot version number. Percentages have at
  most two decimal places. A lower target is raised to passing and flagged by
  `passFloorApplied`. The saved `half_up` rounds the combined total to the nearest
  whole point before comparison. Component minima apply to raw marks.

An attainable preview returns the first allowed `requiredFinal`. An impossible
maximum returns the full requirement and `shortfall`. Failed `hurdles` identify
components and individual shortfalls. Pending `missing` and `exempt` IDs need
marks or an explicitly revised distribution. An unsupported policy has no estimate.
A complete distribution returns `actualPoints, actualBand, passed, finalShortfall`.
The band describes the points earned. Eligibility also requires all minima.
These endpoints leave the enrollment's separate `official_grade` untouched.

## P03 implemented contracts

All routes below use the existing session and API prefix. Only Super Admin can stage,
review, approve, publish or revoke a version. Student routes require a student session.

| Route | Contract |
|---|---|
| `GET /admin/resources` | List resource versions and processing status in the review queue. |
| `POST /admin/resources` | Multipart `metadata` JSON plus an optional `file` PDF. Metadata has `title, attribution, course_id, institution_id, language, level, kind, external_url, allow_download`. Use a null institution for an independent source. Supply a PDF, a URL or both. The server never fetches the URL. Returns `{id, version}` (201). |
| `GET /admin/resources/{id}/versions/{version}` | Metadata, revision, job state and attempts, page labels and extracted page previews with suggested chapter, topic and lesson. `GET …/pages/{page}/image` renders that physical page, including held pages with no text. |
| `PUT /admin/resources/{id}/versions/{version}/pages/{page}/outline` | Edit `chapter, topic, lesson` while in review. Send `expected_revision`. Returns 204. |
| `POST /admin/resources/{id}/versions/{version}/actions/{action}` | Send `expected_revision`. Actions are `review, return, approve, publish, revoke, retry`. A readable PDF goes to review after extraction. A URL-only draft uses the explicit review action. Approval still hides the version from students. Returns 204 or 409 for a stale revision or invalid transition. |
| `POST /admin/resources/{id}/versions/{version}/reprocess` | Multipart `expected_revision` of the latest version and optional replacement `file` with `allow_download`. An empty file field reprocesses the same bytes and inherits the download flag. A replacement defaults to no download. Returns a new draft reference (201). |
| `GET /resources` | Search by `q` against course, title and reviewed page text/outline. Filter by `course_id, institution_id, format, level, language, kind`. Origin 0 means independent. Format is `pdf` or `link`. Language is `en` or `ar`, level is `introductory, intermediate, advanced`, and kind is `lecture, book, handout, reference`. Returns `items, next_offset`. Discovery lists the current published versions of unarchived courses. Matching passages include their physical page, ordinal, optional printed label and excerpt. URL-only versions provide metadata and an outbound link with zero passages. |
| `GET /resources/{id}/versions/{version}/pages/{page}` | Return the exact version and 1-based physical page with accessible extracted text, outline and bookmark state. `GET …/image` renders the same page. An earlier published version remains accessible until revoked. An unavailable page, unapproved version or revoked version returns 404. |
| `GET /resources/{id}/versions/{version}/download` | Attachment for an accessible PDF with the per-version download flag. Returns 403 when download is disabled and 404 when the version is unavailable. |
| `GET /me/library/bookmarks` | Owner's versioned bookmarks. Revoked bookmarks return only anchor and availability fields. |
| `PUT /me/library/bookmarks/{id}/versions/{version}/pages/{page}` and `DELETE` at the same URL | Idempotent save/remove for the owner (204). Page 0 anchors a browse-only link. A revoked anchor can still be removed. |

Passage identity is the resource version and ordinal. P03 stores one passage per
readable page, with the ordinal equal to the physical page. A printed label is
display metadata. Publishing swaps the current search version in a single transaction
and keeps the earlier version's file and passage identity until explicitly revoked.
Student-facing page URLs use `/library/{id}/versions/{version}/pages/{page}`.

## P04 implemented contracts

Migration `0005_assistant` adds one conversation per student and atomic exchanges.
The reader panel and full chat share the same ID. A new page supplies a new context
each time. The API never uses prior questions or selections as academic evidence.

| Method and path under `/api/v1` | Result |
|---|---|
| `POST /conversations` | No body. Create or resume the signed-in student's thread (201, `{id}`). |
| `GET /conversations/{id}/messages?before={messageId}` | Up to 30 exchanges, oldest first within the batch. Use the returned `before` cursor until null. |
| `POST /conversations/{id}/messages` | Store a question and its read-only reply (201). Each exchange returns `messageId, question, state, text, citations, excerpts`. Foreign thread IDs return 404 for both methods. Super Admin receives 403. |
| `GET /health/assistant` | Local file write probe, extraction job counts by status and generator mode/readiness. Ollama checks local model availability. This does not measure answer quality. |

### In-context assistant example

```json
{"text":"Explain circular wait","context":{"courseId":1,"resourceId":7,"version":1,"page":2,"selection":"Circular wait means","scope":"page"},"language":"en","style":"simple"}
```

Use real numeric IDs from the reader. Question text and optional selection each have a
1,200 character limit. The selection must occur on that physical page after whitespace
normalization. A course mismatch or inaccessible source returns 404, an invalid selection
422. Language is `ar` or `en`, style is `simple` or `steps`. Default scope is `page`.
`file` stays within the selected version. `course` searches current publications and also
accepts just a course ID and scope. `versions` compares up to four matching approved
editions of the same resource, including accessible earlier publications. Explicit
this-page wording takes precedence over broader scope.

For a supported exchange the response includes the submitted `question` and e.g.

```json
{"messageId":42,"state":"grounded","text":"Circular wait means each process in a cycle waits for a resource held by the next process.","citations":[{"resourceId":7,"version":1,"page":2,"passageId":2,"title":"Circular wait 1","quote":"Circular wait means each process in a cycle waits for a resource held by the next process."}],"excerpts":[]}
```

The locator's `passageId` is P03's ordinal within that version. Unsupported claims
or invented locators give `insufficient_evidence` with no citations. Provider failure
gives `generation_unavailable` with separate search excerpts (`source, quote, title`).
Withdrawn evidence in history gives `source_unavailable` with historical anchors only.
All links use the immutable P03 page route. P05 adds the explicit save flow below.

Admin version previews add `warnings` keyed by physical page (`text_missing` or
`boilerplate`). Raw text and page images remain available for inspection. New affected
PDFs are held. Review, approval and publication recheck eligibility. Existing published
versions keep their identifiers and status. Retrieval rechecks actual text per page.
Student page responses add `highlights` with sentence text and PDF rectangles in
percentages of the rendered page (left, top, width, height). Use text view for arbitrary
selections, rotated pages, long text layers or missing geometry.

## P05 implemented contracts

All routes use the Student session and private, non-cacheable responses. Each action
belongs to the authenticated account and the owned conversation and message supplied
at creation. The only accepted action kind is `save_note`.

| Method and path under `/api/v1` | Request and result |
|---|---|
| `POST /actions` | Send `kind, conversation_id, message_id`. Returns 201 with `id, kind, conversation_id, message_id, revision, expires_at, state, payload`. |
| `PATCH /actions/{id}` | Send `expected_revision, title`. Returns the replacement preview under the same ID with a new revision and expiry. |
| `POST /actions/{id}/cancel` | Send `expected_revision`. Returns 204 for cancellation and matching cancellation retries. |
| `POST /actions/{id}/confirm` | Send only `expected_revision`. Returns 200 with `{note_id}` for the first committed confirmation and every matching retry. |
| `GET /me/notes?before={noteId}` | Up to 30 owner-only rows with `id, title`, newest by ID. Returns `items, before`. A null cursor ends the list. |
| `GET /me/notes/{id}` | Returns `id, title, text, language, citations`. Each citation adds current `available` and retains the original resource, version, passage and physical page. |

The preview payload is the full text returned by the assistant, answer language,
note title and citation locators with source titles. The default title uses the
question, with whitespace collapsed and a 180-character limit. Only the title is
editable. The API returns the trimmed replacement title for review. Confirmation
and cancellation reject all extra fields. An unknown or foreign proposal, note or
message gives 404. A closed, stale or expired preview and withdrawn or unsupported
evidence give 409 with a specific `detail` code. Preview validity lasts 15 minutes.

### Confirmation service and later actions

- The proposal binds the Student, conversation, message ID and message revision,
  typed payload and proposal revision, expiration, and every cited resource
  version ID and its revision. The service resolves physical page and passage from
  the stored answer, with approved and published indexed evidence. The edit
  endpoint builds a new snapshot under a row lock and advances the revision.
- A confirm acquires the owner-scoped proposal row lock, checks the expected
  revision and current message ownership, then checks pending state and expiry.
  It checks the message revision, rebuilds the payload and validates every cited
  version, exact passage and quote. It takes shared locks on cited version rows,
  which serialize the new write with the admin's exclusive revoke or publish lock.
  An intervening source revision, including supersession, requires a fresh preview.
- The service inserts the Note and marks the proposal confirmed in one transaction.
  The unique `notes.proposal_id` is the durable result binding. On replay the same
  owner and proposal revision resolve that row before the write-time expiry and
  evidence checks. A lost response remains recoverable after expiration or
  withdrawal. The replay only returns the existing note ID.
- Note reads resolve the confirmed proposal's exact saved text and citations. An
  earlier published edition stays linked while accessible. Revocation removes
  navigation to that locator while preserving the owner's snapshot. There is no
  fallback to another edition. Dismissal and Escape use the cancel endpoint.
  Leaving the page without a decision lets the pending preview expire.
- P11 task, P12 card and P15 project actions can extend this contract with their
  own strict input and payload types, domain validators, relevant expected revisions,
  and typed result IDs. Each handler must display the full proposed change, acquire
  any target/source locks, apply the write and store its unique proposal-to-result
  binding within the same transaction. Then it can replay the original result
  through the same owner, revision and state checks. P05 enables note saving only.

## P07 implemented contracts

| Method and path | Contract |
|---|---|
| `GET /me/dashboard` | Student's layout, current term and enrollments, saved targets for official attempts in the term with any `blocked_components` names, and up to three newest private notes. `resource` is the most recently published approved version for a course in the term, ordered by publication time then version row ID. Drafts, revoked versions and archived courses are excluded from this selection. |
| `GET /me/dashboard?resource_id=…&version=…&page=…` | Also returns `resume` for an accessible indexed page of the exact published or superseded version. Missing or revoked context leaves `resume` null. Reader and note return links carry these identifiers. |
| `PUT /me/dashboard` | Send `expected_revision` (0 initially), `order` and `hidden`. Both arrays contain unique known widget IDs. Success increments the layout revision and returns `revision, order, hidden, defaults`. Stale updates return 409 and invalid IDs return 422. Restore defaults by submitting `defaults` as the order and an empty hidden list. |
| `GET /me/enrollments/{id}/marks` | Adds nullable `saved_target`. A stored target returns `{choice, result}`, where `choice` contains `kind` and the optional `value`, and `result` uses current marks and the attempt's policy snapshot. |
| `POST /me/enrollments/{id}/target` | Remains read-only. Send `{kind, value?, revision}` for a percentage, band, or Just Pass. The result includes `targetMet` for a completed distribution. |
| `PUT /me/enrollments/{id}/target` | Same body as preview. Saves a choice explicitly and returns the updated marks sheet. Impossible targets and targets with missing inputs can be saved. The target and marks share a revision. Save increments it and stale writes return 409. Foreign attempts return 404 and self-study returns 422. |
| `DELETE /me/enrollments/{id}/target` | Send `{expected_revision}` to clear. Returns the marks sheet with a null target. Increments the revision when a choice is removed. |

Targets are independent across retakes. Course-target writes leave components, the recorded official grade and the academic profile's cumulative GPA goal intact. The result reports empty, missing, exempt, unsupported, attainable, impossible or complete states through the P02 service.

### Widget preferences

The stable default IDs are `current-term`, `course-target`, `latest-resource` and `saved-notes`. The server stores the order across both visible and hidden IDs and keeps visibility separately. Reads discard retired IDs, preserve the relative order and hidden choices of surviving IDs, and append newly registered IDs in default order. A newly available widget starts visible. Persisted layouts from earlier versions can be read without a backfill.

| Phase | Reserved ID | Data required before registration |
|---|---|---|
| P08 | `gpa` | Verified cumulative GPA and its official policy inputs |
| P09 | `practice` | Student's practice summary and a working destination |
| P10 | `alerts` | Real student course alerts |
| P11 | `tasks`, `upcoming-dates` | Real planner task and date services |
| P14 | `streaks` | Verified activity and streak service |

Register each ID only when its server payload and bilingual widget are available. Add it to the server registry, frontend renderer and compatibility tests in that phase. Reserved IDs are omitted from P07 payloads and controls. Once a widget is released, keep its ID in the registry during a temporary service outage so a hidden choice and saved position survive recovery.

## P08 implemented contracts

Student session only. The server derives the owner. A different student's enrollment returns 404. Super Admin gets 403. Decimal quantities in the transcript are strings. The new `gpa` dashboard widget follows the four P07 defaults and uses the same summary as history.

| Operation | Contract |
|---|---|
| PATCH /me · POST /me/terms | Optional paired ISO dates `starts_on` and `ends_on` must lie in the academic year's two calendar years, follow academic order and avoid overlapping other dated terms. The first profile save accepts an inclusive `opening_cutoff` for positive opening credits. With one, every detailed term must be dated and start later. The opening term is also a hard lower bound. Without a calendar cutoff the baseline covers only periods before that saved opening term. The original dates, balance and term policy are immutable. POST can backfill a prior term without switching the profile. |
| PUT /me/enrollments/{id}/result | Official enrollments only. Send `expected_revision`, `status` and optional `grade`. A pass (`passed`) requires a snapshot band. A failure (`failed`) may omit it. Use no grade with `pending`, `withdrawn` or `incomplete`. A correction replaces both fields. Return the status, grade and incremented enrollment revision. Unknown bands return 422 and stale revisions 409. |
| GET /me/enrollments/{id}/revisions | Returns current state, revision, `legacy_unavailable` and newest-first history. Both result and P02 distribution writes lock the enrollment and archive the complete previous components, outcome, policy ID and snapshot, revision and timestamps in the same transaction. Rejected writes leave no history. P07 target-only edits can cause gaps in revision numbers. Rows present before migration lack earlier audit records. |
| GET /me/gpa | Returns `summary`, `opening`, `current`, policy choices, `guidance` and period-ordered `attempts`. Each has a separate P02 calculation, recorded status and grade, effective repeat selection, credits, grade points, inclusion flag and reason. With a review issue, totals are partial and GPA and target are unavailable. No counted credits also gives a null GPA. |
| POST /me/gpa/scenarios | Optional `goal` defaults to the profile goal. `future_credits` defaults to zero and covers additional graded credits only. Each entry of `attempts` has an owned official `enrollment_id`, status and optional grade. By default the hypothetical result substitutes for that result alone. With `retake: true` add one later attempt of the same course at the selected credit weight under the current institution's current-term policy. The server reruns selection before evaluating the goal. |

To compare historical rules, send only `policy_preview` with `enrollment_id` and a `term_id` owned by the same student at the same institution. This explicitly previews grading the original components under that other term's version. There is no historical policy overwrite operation. All scenarios are read-only. They never change components, outcomes, policy references, revisions or saved goals.

### Reconciliation and repeat decisions

The student transcribes the university result. A grade and status can stand alone when there are no marks. Partial or exempt distributions need resolution. Complete distributions use the P02 rounding, thresholds and all component hurdles. A pass requires a passing band matching the calculation. An explicit `compensation: official` can accept that matching pass despite a missed hurdle. A missing compensation rule leaves that disagreement for review. A recorded failure after a failed hurdle can use the calculated band or a failing designation. Failure earns no credits. A legacy grade with unknown status needs confirmation.

Select among eligible outcomes of the same institution and catalog course. Compare academic year, then fall, spring, summer. The period is mandatory and unique per student, so missing calendar dates never imply registration order and duplicate periods cannot break ties. The newest eligible attempt's repeat rule selects latest, highest grade points (later period wins a tie), or all. Count earned detailed course credits once. Use each attempt's own bands and credit weight. Combine institutions only on an equal scale, without assuming course equivalence. Different scales need a conversion policy. An aggregate balance cannot certify individual prerequisites or identify a replaced course. Students should use detailed terms for such histories.

Use exact opening quality points when supplied, otherwise mark the product of reported GPA and credits as estimated throughout. A balance missing both blocks the GPA. Display GPA rounded half up to two decimals. Compare goals using unrounded points and round a required minimum upward to four decimal places. Five additional credits at a 3.70 goal from 18 points in five credits require 3.80. Zero additional credits compare the current ratio directly.

### Policy publication inputs for P17

The optional `rules.transcript` object belongs to the immutable policy version. It carries `source` and `provenance` plus `failure`, `withdrawn` and `incomplete` (each `zero` or `exclude`), `compensation` (`none` or `official`) and an optional `plan`. Unknown treatments block affected outcomes. Pending, self-study and practice never provide points. A plan includes positive credit `limit`, unique `required` catalog IDs and `prerequisites` mapping each course ID to all required prior passes. Subtract registered official credits excluding withdrawals, then reserve outstanding required hours before displaying elective room. Same-term enrollment and an aggregate balance cannot certify a prerequisite. A missing or archived plan course makes guidance unavailable. Guidance does not block recording actual university history.

P17 publication must restrict writes to Super Admin, validate the institution, active catalog IDs, program applicability, effective terms, distinct IDs, acyclic dependencies, credit cap and supported grade and status semantics. Require a reviewed source location and approval before labeling a university version `verified`. Publish a new numbered version atomically and preserve all existing snapshots. Personal policies cannot claim verified or demo provenance. Legacy policies without provenance display as unverified. Demo v2 uses the unchanged synthetic v1 bands with failure at zero, excluded withdrawals and incompletes, no compensation, an 18-credit limit and compulsory CS301 before CS302. No real institution has been verified here.

## Later route groups

| Group | Operations |
|---|---|
| /practice/templates, /practice/attempts | Create using template, mode, approved scopes or mistakes. Save responses, pause practice, resume, submit, retrieve result, compare and export |
| /me/plans, /me/tasks, /me/calendar | Record availability, preview schedule, confirm revision, reschedule task, complete once, log study time |
| /me/reports, /me/alerts | Course-only academic trends, reports, reminders and acknowledgement |
| /posts, /comments, /follows, /saved-posts | Author, search, tag, react, follow and save through public projections |
| /me/achievements, /leaderboard | Return task totals, streaks and same-university ranking |
| /career, /me/skills, /me/projects | Browse approved paths, compare skills, create project proposal |
| /admin/* | Review templates, policies, content, moderation, AI settings, evaluation results and submitted feedback |

For list endpoints use bounded pagination with next cursor. Return stable machine codes and translation keys. Example error for stale marks follows.

```json
{"code":"STALE_REVISION","messageKey":"marks.reload","currentRevision":4}
```
