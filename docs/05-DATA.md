# 05 · Logical data model

The tables below are an implementation proposal. Each entity has an ID. Keep creation time, update time and revision on mutable records. Use decimal marks, explicit statuses, UTC timestamps and the student's local time zone for calendar boundaries.

## Academic core

```mermaid
erDiagram
    USER ||--o| STUDENT_PROFILE : owns
    STUDENT_PROFILE ||--o{ TERM : records
    UNIVERSITY o|--o{ TERM : hosts
    TERM ||--o{ ENROLLMENT : contains
    COURSE ||--o{ ENROLLMENT : selected
    POLICY_VERSION ||--o{ ENROLLMENT : governs
    ENROLLMENT ||--o{ MARK_COMPONENT : records
    COURSE ||--o{ RESOURCE : covers
    RESOURCE ||--o{ RESOURCE_VERSION : versions
    RESOURCE_VERSION ||--o{ PASSAGE : indexes
    PASSAGE ||--o{ CITATION : supports
    MESSAGE ||--o{ CITATION : cites
```

| Entity | Important columns and constraints |
|---|---|
| User, StudentProfile | role, display_name, locale, timezone, university_id nullable for Other, faculty_id, department_id, year, target_gpa, current_term_id. One profile per student |
| University, Faculty, Department | Catalog hierarchy and active status. Avoid cascading historical deletions |
| Course, Prerequisite, CurriculumRule | course code, title, credits, prerequisite edges, institution, required/elective and term context. Reject self-dependencies and cycles |
| PolicyVersion, GradeBand | university_id or personal owner, scale, thresholds, rounding, repeat rules, minima and version. No overlapping bands. Lock versions used by history |
| Term, OpeningBalance | owner, academic year, season, date range, historical university, prior quality points, counted credits and cutoff. One baseline before detailed terms |
| Enrollment | owner, course, term, kind, attempt index, credits, policy version, target and distribution. Unique student/course/term/attempt. Self-study is excluded from GPA |
| MarkComponent | enrollment, name, maximum, earned nullable, state, step, minimum, is_final. Enforce one final in target calculation |
| Resource, ResourceVersion | course, source institution, type, language, difficulty, URL or file reference, review status, index status and version |
| OutlineNode, Passage, ProcessingJob | hierarchy, version, text, physical page or time/section locator, ordinal and workflow status. Unique passage ordinal per version |
| Conversation, Message, Citation | owner, title, role, body, current context, message_id, version_id, passage_id, locator. Citation must resolve to the cited version |
| Attachment, ActionProposal | owner, purpose, expiry, conversation, proposed payload, expected revision, outcome ID. Temporary uploads never become resources |

## Expansion by capability

| Area | Entities | Key rules |
|---|---|---|
| Reader | Bookmark, Highlight, Note, Flashcard, ReviewEvent, ConceptEdge | Owner and versioned anchor. Notes survive source updates with the old locator |
| Practice | TemplateVersion, Question, QuestionSource, ExamAttempt, AttemptItem, Response, RubricScore, Mistake | Immutable template and item snapshots. Enforce unique submission and one response per item. No FK that writes practice to official marks |
| Planning | Commitment, Availability, PlanVersion, Task, Completion, StudySession, Reminder | At most one active plan per owner and period. One rewarded completion per task. Preserve missed items |
| Reports | CourseReport, Alert, DashboardPreference | Period and source grade revisions, private to owner. Separate practice recommendations |
| Social | Post, Comment, Reaction, Follow, PostSave, Tag, SocialFile, ModerationEvent | Named author, unique follower/followed pair, no self-follow, unique user/post save. Separate public serializers |
| Motivation | DailyChallenge, BadgeAward, UniversityTaskScore | Derive rank from unique completions only. Partition by university. No GPA field |
| Career | CareerPath, Skill, PathSkill, StudentSkill, CareerResource, ProjectPlan | Source each requirement and suggestion from the curated career collection |
| Operations | Feedback, AgentConfig, ModelVersion, ModelEvaluation, JobRun | Versioned settings and model metrics with dataset revision. Reports expose only submitted context |

## Migration order for the first discussion

Users and profiles → catalog and policies → terms, enrollments and components → resources, versions and pages → conversations, messages and citations → notes and action previews. Seed two synthetic students and a Super Admin. Test that changing one student's institution leaves past enrollment snapshots and the other student's dashboard unchanged. Add later modules when their ticket starts.

## P05 confirmed notes

Migration `0006_actions` stores the owner, conversation, exchange and its revision,
typed note payload, cited version revisions, proposal revision, expiry and state in
`action_proposals`. The confirmed proposal supplies the note's immutable content
and owner. The `notes` row has its own stable ID and a unique foreign key to its
proposal. The transaction changes the proposal state and inserts the note together.
The locator snapshot keeps the resource ID, version number, passage ordinal and
physical page exactly as cited. Read-time access checks determine whether each
locator can be followed. [Action API and transaction contract](06-API.md#p05-implemented-contracts)
