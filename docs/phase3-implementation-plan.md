# Phase 3 — Advanced Learning implementation plan

Phase 3 turns the existing syllabus, evidence, revision and planning foundations into an active learning and exam-preparation workspace. All records remain local in IndexedDB, validated at repository boundaries and included in versioned JSON backups. No paid AI APIs, hosted academic database, analytics or automatic data transfer.

## Delivery principles

- Build durable domain models and migrations before feature screens.
- Preserve evidence provenance: distinguish a learner's self-rating from a measured exam result.
- Avoid fabricated scores and forecasts. Show sample size, coverage and uncertainty; withhold forecasts when evidence is insufficient.
- Keep workflows useful with no seeded sample data and while offline.
- Make every computed priority explainable and every derived figure traceable to stored records.
- Continue the warm ivory, restrained charcoal and brass visual language.
- Defer hands-on human/device acceptance until the final QA milestone, while still running automated tests, type checks, lint, formatting and production builds throughout.

## Workstreams

### 3.1 Retrieval practice
- [x] Create reusable prompts linked to a topic and optionally a learning objective.
- [x] Support prompt types such as free recall, explain, compare, apply and worked method.
- [x] Capture an attempt, learner confidence, result rating, notes and timestamp.
- [x] Keep attempt history append-only; update prompt scheduling from attempt outcomes without overwriting prior evidence.
- [ ] Surface due prompts and weakly evidenced objectives.

### 3.2 Past-paper intelligence
- [x] Catalogue a paper with title, subject, examination/session, year, source/reference and notes.
- [x] Store individual questions with paper reference, question number, marks, difficulty, question type and syllabus links.
- [ ] Expose multi-topic and multi-objective question mapping in the UI (the data model and repository already support multiple links).
- [x] Support text-first capture and optional external source references; do not require cloud storage or OCR.

### 3.3 Exam analysis
- Record examination attempts and component results with achieved marks and maximum marks.
- Map questions/components to syllabus areas where evidence exists.
- Show raw marks, percentages and topic coverage transparently.
- Distinguish missing data from zero performance; do not infer topic mastery from an unlinked total.

### 3.4 Academic forecasting
- Build transparent scenarios only from sufficient, relevant historical results.
- Display the evidence window, sample size, assumptions and uncertainty range.
- Withhold forecasts when coverage or sample size is inadequate.
- Never present a deterministic prediction as a guaranteed outcome.

### 3.5 Focus tracking
- Record planned and actual focus intervals, start/end times, interruptions, topic, notes and completion state.
- Keep a manual logging path so the feature remains useful if a timer is paused or the app is backgrounded.
- Avoid collecting unrelated device activity.

### 3.6 Academic timeline and daily briefing
- Build a unified chronological view from existing and new records without duplicating source data.
- Generate a deterministic daily briefing from due revisions, follow-up mistakes, planned sessions and upcoming exams.
- Explain why each item is surfaced and allow navigation to its source record.

## Implementation sequence

1. [x] Versioned data model, IndexedDB migration, backup migration and repository validation for retrieval and past-paper records.
2. [x] Retrieval-practice domain logic, repositories, tests and first complete workflow.
3. [x] Past-paper catalogue and question bank, including syllabus mapping (search refinement remains for later polish).
4. Exam attempt/result capture and evidence-backed analysis.
5. Focus tracking with resilient manual logging.
6. Unified academic timeline and deterministic daily briefing.
7. Forecasting only after result data and minimum-evidence rules are in place.
8. Responsive UI polish, documentation and automated verification.

## Acceptance gates

- Every new table has Zod validation, foreign-key checks, repository tests and backup migration coverage.
- Restore validation catches dangling and cross-parent references for all new records.
- Append-only history cannot be silently rewritten or deleted through ordinary UI flows.
- No sample records are seeded.
- CI passes tests, TypeScript, formatting, lint, production build and offline asset checks.
- Human acceptance remains explicitly pending until final QA.
