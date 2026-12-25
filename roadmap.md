# Nexus Roadmap

**Phases 1–5 are implementation-complete on their respective milestone branches.** Hands-on browser and device acceptance remains deferred until the final QA milestone. Implementation-complete does not mean human-accepted.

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

**Implementation status: complete on `nexus-phase3`. Automated verification passed on the final implementation commit.**

### Implemented
- [x] IndexedDB schema v6 and sequential JSON backup migration through v5
- [x] Retrieval prompts, append-only attempts, confidence ratings and bounded review intervals
- [x] Due retrieval queue and thin-evidence objective surfacing
- [x] Past-paper catalogue and question bank with multi-topic and multi-objective mapping
- [x] Exam result create/edit/delete, overall or component-level marks, configured full-mark checks and pass-threshold analysis
- [x] Result-to-subject/topic/objective coverage links without falsely allocating component marks to every mapped topic
- [x] Evidence-gated readiness bands: at least three distinct, fully scored sittings; all configured components must be present; historical median/MAD range and evidence window
- [x] Focus timer with persisted start state, interruption capture, completion history and manual backfill
- [x] Unified timeline across exam results, focus, revisions, mistakes, study sessions, retrieval attempts and mastery evidence
- [x] Deterministic daily briefing for due revisions, retrieval, follow-ups, planned study and upcoming examinations, with source navigation
- [x] Validated repositories, foreign-key checks, backup migration and regression tests for new records
- [x] Warm-ivory responsive workspace and navigation for Active Learning and Exam & Progress

### Scope
- [x] Retrieval practice and active-recall workflows with dated attempt history
- [x] Past-paper catalogue and question bank linked to multiple syllabus topics/objectives
- [x] Exam attempts, component results and evidence-backed performance analysis
- [x] Transparent academic readiness ranges with minimum-evidence gates and uncertainty
- [x] Focus tracking with timer and manual logging
- [x] Unified academic timeline/history
- [x] Deterministic daily briefing with explainable priorities and source links
- [x] Versioned IndexedDB and backup migrations, repository validation and regression coverage
- [x] Responsive warm-ivory UI, documentation and automated CI verification

**Human/device acceptance remains deferred to final QA.** The readiness band is a historical planning aid, not a guaranteed grade prediction; topic links indicate coverage and do not distribute marks across topics.

Implementation sequence and acceptance rules: [Phase 3 implementation plan](./docs/phase3-implementation-plan.md).

## Phase 4 — AI Integration

**Implementation status: complete on `nexus-phase4`.**

Automated verification passed: [GitHub Actions run #51737848449](https://github.com/zeroxx849/nexus/actions/runs/51737848449) — 80 tests, type-check, formatting, lint, production build and offline-asset verification. Browser/device acceptance remains deferred to the final QA milestone.

Structured Nexus Intelligence Exchange using explicit JSON export/import, context packaging and validation. No automatic data transfer and no paid AI APIs.

### Implemented so far
- [x] Phase 4 privacy, architecture and acceptance contract
- [x] Subject-scoped context package builder with syllabus relationship backbone
- [x] Category-level inclusion for resources, mastery, revision, mistakes, study/focus, retrieval, exams/results and past papers
- [x] Free-text fields excluded by default, with explicit opt-in
- [x] Provider-neutral exchange prompt and versioned structured response schema
- [x] Response size, shape, package ID and evidence-source validation; imported content is review-only
- [x] Reopen a previously exported context package after reload, validating version, scope, counts, record IDs and free-text manifest
- [x] Explicit approval flow for selected topic-linked suggestions to create planned sessions on a chosen date
- [x] Intelligence Exchange workspace, navigation and offline route warm-up
- [x] Complete automated verification, privacy/security review and final CI pass

Implementation sequence and privacy/acceptance contract: [Phase 4 implementation plan](./docs/phase4-implementation-plan.md).

## Phase 5 — Reliability and Refinement

**Implementation status: complete on `nexus-phase5`.** Final automated verification passed on commit `f97c463d90a58cc073be60c5394c5e0cce574273`. Manual browser/device acceptance remains deferred to the final QA milestone.

### Implemented so far
- [x] Phase 5 reliability plan and acceptance contract
- [x] Backup parser enforces the 25 MB limit before JSON parsing
- [x] Backup timestamp and record-count manifest validation, preserving legacy schema migration
- [x] Restore preview surfaces unknown tables; invalid-record and relationship errors include actionable examples
- [x] Offline shell reports warmed route coverage instead of claiming readiness after registration alone
- [x] Share one explicit navigation-cache name between Workbox and app-shell warm-up, so warmed pages are served by the navigation strategy
- [x] Optional browser storage estimate and explicit persistent-storage request
- [x] Optional Devanagari digit display for dates and timestamps; stored academic dates remain canonical
- [x] Regression tests for backup limits/manifests, legacy settings, mixed Nepali-English JSON round-trips and offline warm-path coverage
- [x] Production bundle baseline captured: 644.77 kB main entry (199.57 kB gzip), route chunks already split

### Completion checklist
- [x] Add retry action when offline cache warm-up is incomplete
- [x] Add unit tests for full versus partial offline warm-up classification and generated Vercel preview worker guard
- [x] Prevent service-worker registration on temporary Nexus Vercel preview URLs
- [x] Broaden offline/PWA readiness, route-coverage and preview-host tests
- [x] Complete source-level mobile, keyboard-navigation and mixed-script typography review (device acceptance remains deferred)
- [x] Measure production chunks and verify route-level code splitting; retain the current main chunk rather than applying speculative manual chunk rules
- [x] Add a strict Prettier check for new Phase 5 PWA test source; retain the repository-wide normalization pass for legacy files
- [x] Complete full automated verification and final source-level audit
- [x] Keep manual browser/device acceptance deferred until the final QA milestone

Implementation sequence and acceptance contract: [Phase 5 implementation plan](./docs/phase5-implementation-plan.md).

## Phase 6 — Final Acceptance & Release Readiness

**Status: pending human acceptance.** Phases 1–5 are implementation-complete; this phase verifies real browser/device behaviour and records the release decision. It is not counted as another feature implementation phase.

- [ ] Complete launch, navigation and local persistence checks.
- [ ] Verify core academic workflows across Phases 1–4 using test records.
- [ ] Verify backup/restore in a separate clean profile and data erasure only after a verified backup.
- [ ] Verify offline launch and warmed-route behaviour on a service-worker-capable production-like origin. Temporary Vercel previews intentionally disable service-worker registration.
- [ ] Verify mobile layout, keyboard navigation and Nepali/mixed-language rendering on the target device.
- [ ] Record Pass/Fail/Blocked outcomes and known issues in [the final acceptance checklist](./docs/final-acceptance-checklist.md).
- [ ] Obtain explicit approval before merging to `main` or deploying production.

**Current release decision: not yet accepted; no production deployment authorized.**

## Non-negotiable constraints
- Local-first academic data; no hosted academic database.
- Free-first; no paid AI APIs.
- No telemetry, ads or subscriptions.
- No deployment or publishing without explicit approval.
- Never relabel unfinished work as complete.
