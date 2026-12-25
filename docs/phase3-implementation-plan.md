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
- [x] Surface due prompts and objectives with fewer than two linked mastery observations; this is an evidence-coverage signal, not a mastery judgement.

### 3.2 Past-paper intelligence
- [x] Catalogue a paper with title, subject, examination/session, year, source/reference and notes.
- [x] Store individual questions with paper reference, question number, marks, difficulty, question type and syllabus links.
- [x] Expose multi-topic and multi-objective question mapping in the UI.
- [x] Support text-first capture and optional external source references; do not require cloud storage or OCR.

### 3.3 Exam analysis
- [x] Record one overall subject result or component-level results with achieved marks, configured maximum marks, grade, date and notes.
- [x] Validate exam/subject/component relationships and prevent duplicate or mixed overall/component records.
- [x] Map result records to syllabus topics and objectives where evidence exists.
- [x] Show raw marks, percentages, configured pass thresholds and syllabus coverage transparently.
- [x] Distinguish missing data from zero performance; do not infer topic mastery or allocate marks to every linked topic.

### 3.4 Academic forecasting
- [x] Build a historical planning band only after at least three distinct fully scored exam sittings.
- [x] Require every configured assessment component for a component-based sitting before it qualifies.
- [x] Display the evidence window, sample size, median-based midpoint, median-absolute-deviation range and trend.
- [x] Withhold the range when coverage or sample size is inadequate; label it as descriptive planning evidence, not a grade prediction.

### 3.5 Focus tracking
- [x] Record planned and actual focus intervals, start/end times, interruptions, optional topic, notes and completion state.
- [x] Persist active session start times so elapsed time survives refreshes/backgrounding.
- [x] Provide manual backfill for sessions completed without the timer.
- [x] Avoid collecting unrelated device activity.

### 3.6 Academic timeline and daily briefing
- [x] Build a unified chronological view from exam results, focus sessions, revisions, mistakes, study sessions, retrieval attempts and mastery evidence without duplicating source data.
- [x] Generate a deterministic daily briefing from due revisions, due retrieval, follow-up mistakes, planned sessions and upcoming exams.
- [x] Explain why each item is surfaced and link to its source workflow.

## Implementation sequence

1. [x] Versioned data model v6, IndexedDB migration, sequential backup migration and repository validation for all Phase 3 records.
2. [x] Retrieval-practice domain logic, repositories, tests and first complete workflow.
3. [x] Past-paper catalogue and question bank, including multi-topic and multi-objective syllabus mapping.
4. [x] Exam result capture, component integrity and evidence-backed analysis.
5. [x] Focus tracking with resilient timer and manual logging.
6. [x] Unified academic timeline and deterministic daily briefing.
7. [x] Evidence-gated readiness bands with uncertainty and complete-component requirements.
8. [x] Responsive UI polish, documentation and automated verification (final CI passed on commit `2b2ab1750cf76abd12290f599d092ce7a8005f04`).

## Acceptance gates

- Every new table has Zod validation, foreign-key checks, repository tests and backup migration coverage.
- Restore validation catches dangling and cross-parent references for all new records.
- Append-only history cannot be silently rewritten or deleted through ordinary UI flows.
- No sample records are seeded.
- CI passes tests, TypeScript, formatting, lint, production build and offline asset checks.
- Human acceptance remains explicitly pending until final QA.
