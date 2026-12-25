# Nexus — Academic Intelligence

**Understand. Plan. Execute. Improve.**

Nexus is a private-by-design, local-first academic workspace for one student. It is built with TanStack Start/Router, React and TypeScript. Academic records are stored in the browser using Dexie/IndexedDB; there is no hosted academic database or account system.

## Phase 1 — Foundation

**Implementation complete. Final human acceptance is intentionally deferred until the project's final QA milestone.**

The Foundation includes:
- Dashboard with live local record counts and upcoming examinations
- Academic Brain: academic levels, years, subjects, chapters, topics, learning objectives and prerequisite links
- Reviewed syllabus outline import from pasted or uploaded plain text
- Full create, edit, archive and restore workflows for syllabus records
- Examination creation, editing, deletion, countdowns and configurable assessment components, including component editing and allocation summaries
- Study resource library with create, edit, archive, restore and search
- Resource links to subjects, chapters and topics
- Search and filtering across syllabus, examinations and resources
- Settings for time zone, date format and theme
- Validated JSON backup/restore, semantic relationship checks and explicit local-data erasure
- Local-first Dexie repositories, Zod validation, parent-child relationship checks and live IndexedDB updates
- Production service-worker generation, app-shell precaching for all core workspaces through Phase 4 and guarded registration for offline use
- Warm ivory workspace, restrained brass accents, charcoal typography and responsive navigation

No sample academic records are seeded. The interface uses genuine empty states.

## Phase 2 — Academic Intelligence

**Implementation complete. Final human acceptance is intentionally deferred until the project's final QA milestone.**

The integrated Academic Intelligence system includes:
- Four evidence dimensions: exposure, understanding, recall and application
- Dated evidence linked to syllabus topics and optional learning objectives
- Topic- and objective-level summaries, evidence history, evidence counts and weakest dimensions
- No arbitrary mastery percentage; strength signals require repeated observations
- Explainable Weakness Radar flags for repeated low evidence, stale or missing evidence, unresolved mistakes and prerequisite concerns
- Spaced revision with outcome-based interval adjustment, automatic initial scheduling and protected append-only review history
- Revision-cycle completion without deleting the review trail
- Mistake journal linked to topics and optional objectives, with cause, correction, editing, resolution and follow-up dates
- Capacity-aware daily planner using weakness signals, due revisions, follow-up checks and exam proximity
- Persistent daily capacity, included in portable settings and backups
- Manual study-session overrides and atomic generation of suggested sessions
- Dexie schema v4 migrations and sequential backup upgrade paths

The Learning Intelligence screen is available at `/learning-intelligence`; the connected planner, revision, weakness and mistake workspace is available at `/study-system`.

## Phase 3 — Advanced Learning

**Implementation complete on `nexus-phase3`; final automated verification passed.**

The Advanced Learning workspace includes:
- Active-recall prompts with dated answer attempts, confidence ratings, review scheduling, due queue and append-only attempt history
- Evidence-coverage signals for objectives with fewer than two linked mastery observations
- Past-paper catalogue and question bank with multi-topic and multi-objective syllabus mapping
- Exam result journal with create/edit/delete, overall or component-level scores, configured full-mark validation, pass-threshold status and syllabus coverage links
- Focus timer with persisted start time, interruption count, completion history and manual session backfill
- Daily briefing for due revisions, retrieval prompts, mistake follow-ups, planned sessions and upcoming exams, with explanations and source links
- Academic timeline across results, focus, revisions, mistakes, study sessions, retrieval attempts and mastery evidence
- Readiness planning band withheld until at least three distinct fully scored sittings are available; component-based sittings require all configured components. The band shows the historical evidence window and uncertainty, and is not a grade prediction.

The Active Learning workspace is available at `/advanced-learning`; Exam Results, Focus Tracker, Daily Briefing, Academic History and Readiness are available at `/academic-insights`.

Phase 3 uses Dexie schema v6 and a sequential JSON backup migration from schema v5. Result-to-topic links record assessment coverage; they do not imply that a whole component's marks belong to each mapped topic.

## Verification

Automated CI checks include:
- Domain and repository tests, including fake IndexedDB CRUD, relationship validation, schema migration, backup integrity, mastery, planner, revision, retrieval, past-paper, exam-result, focus and academic-insight workflows
- TypeScript type-check
- Prettier source-formatting pass (CI currently normalizes files rather than enforcing a no-diff check)
- ESLint
- Production build
- Checks that the generated service worker, manifest and app icon exist

See [GitHub Actions](https://github.com/zeroxx849/nexus/actions) for current results.

**Human acceptance is deliberately deferred.** At the final QA milestone, verify browser persistence, backup/restore, erasure, mobile and Nepali/mixed-language rendering, and offline reload on the target device. A generated and precached service worker is not by itself proof that real offline use has been tested.

## Development

Requirements: Bun (latest stable) and a modern browser.

```bash
bun install
bun run dev
```

Verification commands:

```bash
bun run test
bunx tsc --noEmit
bunx prettier --write .
bun run lint
bun run build
```

## Privacy and data principles

- Academic records stay in IndexedDB on the user's device.
- No hosted academic database, user account system, analytics, advertising, or paid AI API is part of the application.
- No academic data is sent to an external AI service.
- Backups are explicit user-initiated JSON exports.
- Restores are validated before data is changed.
- Deployment and publishing require explicit approval.

## Roadmap

See [roadmap.md](./roadmap.md) for implementation status. The remaining hands-on checks are documented in the [final acceptance checklist](./docs/final-acceptance-checklist.md).

## Nexus Intelligence Exchange

The Intelligence Exchange is a manual, provider-neutral workflow. Nexus prepares a subject-scoped JSON context package locally; the user reviews and downloads it, then chooses whether to share it with an external AI tool. Nexus makes no AI-provider requests and has no API keys, account connection, automatic upload, or paid AI API dependency. Free-text notes and answers are excluded unless explicitly enabled. Structured external responses are size-limited, schema-checked, bound to the exact context package, and displayed for review. They never update academic records automatically; selected topic-linked suggestions can become planned study sessions only after a separate user approval. See [the Phase 4 implementation plan](./docs/phase4-implementation-plan.md).

## Phase 5 — Reliability & Refinement

**Implementation complete on `nexus-phase5`.** Final automated verification passed; real browser/device acceptance remains deferred to the final QA milestone. The current implementation hardens backup validation and restore diagnostics, reports actual offline cache readiness with retry support, prevents stale service workers on temporary Vercel previews, adds browser storage estimates and an explicit persistence request, and supports optional Devanagari digits in displayed dates. Mixed Nepali and English text is preserved in JSON backups. Browser storage estimates are not guarantees, and persistent storage is not a substitute for an external backup.

See [the Phase 5 implementation plan](./docs/phase5-implementation-plan.md).
