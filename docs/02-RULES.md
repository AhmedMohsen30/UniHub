# 02 · Business rules and calculations

## A. Academic records

A course is an admin catalog record. An enrollment is one student's attempt in one term. Preserve each attempt and its grading-policy snapshot when the student changes university. Editing a historical policy requires a deliberate recalculation preview. Self-study can use learning tools without academic credits. Recommending a course respects prerequisites and mandated selections even under credit hours. Flag missing prerequisites where a recommendation cannot be verified.

Use decimal arithmetic. Store earned marks, maximum, allowed increments, mandatory minimums and explicit pending, graded or exempt status. Missing marks differ from zero. Reject negative marks, earned above maximum, nonpositive maxima and inconsistent totals. Resolve exemptions through an explicit revised distribution before computing. Do not assume every course totals 100.

## B. Required final mark

Only calculate for a requested percentage, grade band mapped to a threshold, or Just Pass. The following assumes additive components. A separate platform template is required for unusual weighted policies. Do not invent a formula for an unsupported policy.

1. Resolve the attempt's total possible points T, final maximum F, pass requirement P in points and mandatory final minimum M. For Just Pass use P. Otherwise convert the chosen threshold into points using the saved policy.
2. When passing is required, take the higher of the target and P. Flag any unmet mandatory non-final hurdle. If the hurdle is already failed, no final score can restore eligibility unless the policy explicitly allows compensation.
3. With all non-final marks resolved, sum them as S. For a raw threshold H, calculate `required = ceil_to_step(max(0, H − S, M), step)`. Use the actual policy for rounding. When totals are rounded before grading, find the first allowed final mark meeting the rounded threshold and every hurdle. Verify the result by recomputing the outcome.
4. Return impossible if the required mark exceeds F. Never clamp to F. If other marks are pending, return the missing components and no definitive number. Optionally calculate a labeled what-if from supplied hypothetical marks.
5. No requested target means no unsolicited table of attainable grades. Once a final is recorded, show the actual outcome. Keep scenarios isolated from the official record.

| T | S | F | Request | Extra rule | Expected |
|---:|---:|---:|---|---|---|
| 100 | 30 | 60 | 85% | Pass 50 | 55/60 |
| 100 | 30 | 60 | Just Pass | Pass 50, final minimum 24 | 24/60 |
| 100 | 30 | 60 | 95% | Pass 50 | Impossible, needs 65 |
| 150 | 47 | 90 | 75% | Whole marks, raw threshold | 66/90 |
| 100 | 30 | 60 | 85% | One pending assignment | Pending, list the assignment |

## C. Weighted GPA

Map final outcomes to points using the relevant scale and band boundaries. Select counted attempts using the recorded policy, for example latest, highest or all. Do not double-count repeated credits by default. Determine whether failures, withdrawals and incomplete statuses count from policy. Flag missing rules or incompatible scales for review. An empty denominator yields unavailable.

`GPA = sum(counted credits × grade points) / sum(counted credits)`

For 3 credits at 4.0 and 2 at 3.0, GPA is 18/5 = 3.60. If the current counted points Q and credits C remain unchanged and U new graded credits are known, the required average for goal G is `(G × (C + U) − Q) / U`. Example with Q = 18, C = 5, U = 5 and G = 3.7, the required average is 3.8. Report a goal beyond the scale as infeasible. With zero future credits, compare current GPA directly. Retakes replacing previous grades require recomputing the counted set. Never use a rounded opening GPA as exact quality points. Label estimates when imported history is incomplete and avoid overlapping imported balances with individual attempts.

## D. Assessment lifecycle

- A student requests a template, scope and mode. Types are Quick Quiz, Chapter Quiz, Midterm Simulation, Final Simulation and Revision Exam. The published template fixes question count, difficulty mix, duration and marks. No adaptive changes. Ensure sufficient supported questions or return an explicit shortage.
- Support MCQ, true/false, essay, completion, matching, short answer, problem solving and code review. Snapshot questions, rubric, sources and template version when starting. Keep answer keys hidden until submission.
- Practice can pause and resume with remaining time. Simulation uses a server deadline even after a reload or exit. Submit once at expiry, including partial answers. Retrying creates a new attempt. Review and export are separate from the active session.
- Use deterministic keys for objective answers. For open responses show rubric-based partial credit, explanation and uncertainty. Never execute code. Unsupported judgments stay pending review. Store mistakes with evidence, attempts and resolution history. No score writes to university records.

## E. Plans, motivation and community

A plan is opt-in. Collect time zone, availability, fixed commitments, daily maximum, selected rest days, subject difficulty and known deadlines. Never invent an exam date. When work exceeds capacity, return unscheduled minutes and options. On missed work, keep the current plan, notify, preview an alternative on request and apply only after confirmation. More work or shorter breaks must respect agreed limits. A report cannot modify a plan. Rescue mode creates a short proposed schedule, source-linked review and optional practice.

Proposed counting rule for R11 · One unique completed task earns one completion, even if reopened. Use completion date in the student's local time. One or more earns one streak day. Count unique task IDs in the same university cohort, display tied ranks equally and expose only display name, rank and count. No cross-university blending for Other. Revisit ranking period before release. No grades on public endpoints.

Post and comment authors can manage their own content. Reserve moderation and blocking for Super Admin. Keep community files separate from private attachments, approved resources and the search index.
