# 06 · Proposed HTTP interface

Use the project's current routing convention when present. Examples assume JSON under `/api/v1`. Server resolves the current user from local sign-in. IDs in request bodies never grant access. Send decimals as strings. Use 201 for creation, 202 for queued work, 403 for wrong role, 404 for unknown or out-of-scope private objects, 409 for stale state and 422 for validation. A valid but impossible target is a 200 domain result.

## First discussion

| Method and path | Input | Result |
|---|---|---|
| POST /sessions, GET /me | Local account, then current session | Role and own profile |
| PATCH /me, PUT /me/dashboard | Allowed profile fields or ordered visible widgets | Updated profile or persisted layout |
| GET /courses, POST /admin/courses | Filter or admin course definition | Catalog including courses with zero resources |
| POST /me/terms, POST /me/enrollments | Year and season, then term, course, kind, credits and policy | New term or attempt |
| PUT /me/enrollments/{id}/marks | Expected revision and complete component distribution | Validated revision, all or nothing |
| POST /me/enrollments/{id}/target | Target kind, value if needed, revision | Deterministic preview without writing marks |
| GET /me/gpa, POST /me/gpa/scenarios | Selected history or hypothetical attempts | Counted credits, points, GPA and reasons |
| POST /admin/resources | Course, source metadata and file or URL | Draft with processing job ID |
| GET /admin/jobs/{id}, POST /admin/resources/{id}/publish | Job or reviewed draft version | Status or published version |
| GET /resources, GET /resources/{id}/versions/{v}/pages/{n} | Filters or locator | Approved results or exact page |
| POST /conversations, POST /conversations/{id}/messages | Title, then user text and context | Saved message, state, answer and locators |
| POST /actions, POST /actions/{id}/confirm, POST /actions/{id}/cancel | Action and source message, then preview ID and revision | Preview, one durable action or cancellation |
| GET /me/notes | Private query | Owner notes and citations |

### Final score example

POST /me/enrollments/e1/target

```json
{"kind":"percent","value":"85","revision":3}
```

```json
{"status":"attainable","earned":"30","requiredFinal":"55","finalMax":"60","targetPoints":"85","policyVersion":"demo-v1","revision":3}
```

For `just_pass` omit value. Other results include `pending` with missing component IDs, `impossible` with a reason and `complete` with actual outcome. No target is calculated by default.

### In-context assistant example

```json
{"text":"What does circular wait mean here?","context":{"courseId":"os","resourceId":"lab","version":1,"page":2},"language":"en","style":"simple"}
```

```json
{"state":"grounded","messageId":"m7","text":"Each process in the cycle waits for a resource held by the next process.","citations":[{"resourceId":"lab","version":1,"page":2,"passageId":"p2"}],"actions":["save_note","save_card","create_task"]}
```

An unsupported claim returns `insufficient_evidence` with no invented citation. An unavailable model returns `generation_unavailable` and any matched excerpts labeled as search results. Confirming a saved preview twice returns its original result ID. Changing the payload requires a new preview.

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
