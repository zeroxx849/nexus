# Nexus Roadmap

**Phase 1 and Phase 2 implementation is complete on `nexus-phase2`.** Automated verification is green on the most recent completed code run; the latest documentation and final regression-test commits are running through CI. As requested, all hands-on human acceptance checks are deferred until the final QA milestone. The two phases are implementation-complete, not yet human-accepted.

## Phase 1 — Foundation


**Implementation status: complete.**

### Implemented
- [x] TanStack Start/Router application shell and responsive navigation
- [x] Minimal premium workspace design system: warm ivory, charcoal typography and restrained brass accents
- [x] Dashboard with live local counts and upcoming examinations
- [x] Academic levels, academic years, subjects, chapters and topics create/edit/archive/restore
- [x] Learning objectives create/edit/archive/restore and prerequisite links
- [x] Reviewed plain-text syllabus outline import
- [x] Resource create/edit/archive/restore, search and subject/chapter/topic links
- [x] Examination create/edit/delete, date countdowns and search
- [x] Assessment component create/edit/delete, mark summaries and weighting checks
- [x] Settings for time zone, date format and theme; warm light theme is the default
- [x] Local Dexie/IndexedDB persistence, Zod validation, live updates and parent-child relationship validation
- [x] JSON backup validation, restore planning, semantic relationship checks, restore and explicit erase controls
- [x] Production service-worker generation, guarded registration and app-shell precaching
- [x] Domain tests, fake-IndexedDB repository tests and GitHub Actions verification
- [x] Removed Lovable preview error telemetry from the application

### Final human acceptance — deferred
- [ ] Browser smoke test: create/edit/archive/restore records, navigate, refresh and confirm IndexedDB persistence
- [ ] Browser smoke test: export backup, restore into a clean browser profile, verify records and relationships
- [ ] Browser smoke test: erase local data and confirm empty state
- [ ] Verify offline reload after the service worker has installed and warmed the app shell
- [ ] Verify responsive behaviour and Nepali/mixed-language text rendering on a real device

**Phase 1 implementation is complete. Formal human acceptance is deferred to the final QA milestone.**

## Phase 2 — Academic Intelligence

**Implementation status: complete.**

### Implemented
- [x] Mastery evidence across exposure, understanding, recall and application
- [x] Dated evidence linked to syllabus topics and optional learning objectives
- [x] Topic- and objective-level rollups, evidence counts, weakest dimensions and evidence history
- [x] No arbitrary mastery percentage; strength signals require repeated observations
- [x] Weakness Radar with explainable signals, confidence and prerequisite awareness
- [x] Adaptive daily planner with priorities, exam proximity, follow-up checks and capacity limits
- [x] Persistent daily capacity stored in portable settings and included in backups
- [x] Suggested study-session generation is atomic; manual sessions can be created, edited, completed, skipped and deleted
- [x] Spaced revision with outcome-based interval adjustment and automatic initial scheduling
- [x] Append-only revision history; schedule updates and history writes are atomic
- [x] Revision history is protected from accidental deletion; revision cycles can be completed without deleting their history
- [x] Mistake journal linked to topics and optional objectives, with cause, correction, editing, resolution and follow-up dates
- [x] Sequential Dexie v4 and JSON backup migrations
- [x] Unit, repository, planner, revision workflow, backup and relationship-integrity tests
- [x] GitHub Actions checks for tests, TypeScript, formatting, lint, production build and offline assets

### Final human acceptance — deferred
- [ ] Browser test: record topic and objective evidence; confirm rollups and automatic revision scheduling
- [ ] Browser test: rate revision outcomes; confirm intervals change and every review appears in history
- [ ] Browser test: confirm Weakness Radar reasons match evidence, mistakes and prerequisites
- [ ] Browser test: create, resolve and review a mistake with a follow-up date; confirm planner prioritisation
- [ ] Browser test: generate and manually override study sessions; confirm capacity persists after refresh and completed/skipped sessions affect remaining time
- [ ] Browser test: export and restore a schema v4 backup containing all Phase 2 records, settings and relationships
- [ ] Mobile layout and Nepali/mixed-language rendering verified on the target device

**Phase 2 implementation is complete. Formal human acceptance is deferred to the final QA milestone.**

See [Phase 2 implementation plan](./docs/phase2-implementation-plan.md).

## Phase 3 — Advanced Learning

**Implementation status: in progress on `nexus-phase3`, branched from the verified Phase 2 head.**

### Implemented so far
- [x] IndexedDB schema v5 and portable backup migration from schema v4
- [x] Validated local repositories with parent/subject/topic/objective integrity checks
- [x] Retrieval prompt creation, answer attempts, confidence ratings and append-only attempt history
- [x] Explainable retrieval interval scheduling with bounded intervals
- [x] Past-paper catalogue and question bank with syllabus-linked topic/objective mappings
- [x] Active Learning workspace and navigation entry
- [x] Repository, migration, scheduling and route-registration tests

### Scope
- [x] Retrieval practice and active-recall workflows with dated attempt history
- [x] Past-paper catalogue and question bank linked to syllabus topics/objectives
- [ ] Exam attempts, component results and evidence-backed performance analysis
- [ ] Transparent academic forecasting with minimum-evidence gates and uncertainty ranges
- [ ] Focus tracking with timer and manual logging
- [ ] Unified academic timeline/history
- [ ] Deterministic daily briefing with explainable priorities
- [ ] Extend versioned IndexedDB and backup migrations for exam results, focus logs and any further Phase 3 records; retain regression coverage
- [ ] Responsive warm-ivory UI, documentation and full CI verification

Implementation sequence and acceptance rules: [Phase 3 implementation plan](./docs/phase3-implementation-plan.md).

**Human/device acceptance remains deferred to final QA.**

## Phase 4 — AI Integration
Structured Nexus Intelligence Exchange using explicit JSON export/import, context packaging and validation. No automatic data transfer and no paid AI APIs.

## Phase 5 — Reliability and Refinement
Offline/PWA hardening, Nepali and mixed-language support, responsive usability, performance, data recovery, documentation and final QA.

## Non-negotiable constraints
- Local-first academic data; no hosted academic database.
- Free-first; no paid AI APIs.
- No telemetry, ads or subscriptions.
- No deployment or publishing without explicit approval.
- Never relabel unfinished work as complete.
