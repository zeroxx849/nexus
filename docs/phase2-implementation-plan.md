# Phase 2 — Academic Intelligence implementation plan

## Product objective

Turn Nexus from a structured academic record keeper into a practical learning system. Recommendations must be explainable, grounded in student-entered evidence, editable by the student, and fully usable without an AI service or network connection.

## Delivery sequence

### 2.1 Mastery evidence foundation
- Record learning evidence against a topic and, where applicable, an individual learning objective.
- Track four distinct dimensions: exposure, understanding, recall and application.
- Store the evidence event, date/time, evidence type, optional notes, confidence/self-rating and source (for example: lesson, self-explanation, closed-book recall, worked problem or exam question).
- Preserve history. New evidence updates the current view; it must not erase earlier attempts.
- Derive status from transparent rules. Do not present an arbitrary percentage as objective mastery.

### 2.2 Progress and weakness radar
- Show coverage and evidence freshness separately from mastery.
- Identify topics with missing evidence, weak recall/application evidence, repeated difficulty or overdue review.
- Surface prerequisite gaps and explain why a topic is flagged.
- Link every signal to the underlying records and provide a way to correct or dismiss a mistaken signal.

### 2.3 Spaced revision
- Create revision items from topic/objective evidence and mistake-journal entries.
- Schedule the next review using a simple, deterministic, testable interval policy that can be tuned later.
- Support due, upcoming, completed, snoozed and manually rescheduled states.
- Retain review history and never silently discard a missed review.

### 2.4 Adaptive study planner
- Build a daily/weekly plan from due reviews, weak areas, exam dates, prerequisites and the student's available study time.
- Explain each suggested task's priority.
- Allow manual add, reorder, complete, skip and reschedule actions.
- Never claim a task was completed unless the student records completion.

### 2.5 Mistake journal
- Capture the question/context, student's response, correction or lesson learned, related subject/topic/objective, mistake category and date.
- Link mistakes to revision and planner tasks.
- Support search, filtering and resolution status.

## Data and engineering rules

- Keep all academic data in Dexie/IndexedDB; no hosted database, account system, analytics or paid AI API.
- Use versioned Dexie schema migrations. Existing Phase 1 data must remain intact.
- Validate all writes and imported values with Zod and repository-level reference checks.
- Preserve JSON backup/restore compatibility; include new Phase 2 tables in exports and safe restore validation.
- Use deterministic domain functions for mastery summaries, weakness signals, review scheduling and plan prioritisation.
- Keep calculations explainable in the UI; distinguish recorded evidence from derived recommendations.
- Add tests for migrations, relationships, scheduling boundaries, stale/missing evidence and empty states.
- Do not seed fake academic progress or sample mistakes.

## Phase 2 acceptance gate

- A student can record, edit and review mastery evidence for a topic/objective across all four dimensions.
- Progress summaries update from real evidence and show their basis.
- Weakness signals identify the underlying reason and link to relevant syllabus items.
- Revision scheduling handles due, completed, missed and rescheduled reviews predictably.
- Planner suggestions respect available time and exam dates, explain their priority and remain editable.
- Mistakes can be recorded, linked, searched and resolved.
- Existing Phase 1 records survive migration; backup/restore round-trips all Phase 2 data.
- Tests, type-check, lint, formatting and production build pass.
- Manual browser checks confirm persistence and responsive usability.

Phase 2 is not complete until all acceptance criteria pass. Phase 1's separate browser acceptance gate remains open until explicitly verified.
