# Nexus Roadmap

**Current phase: Phase 1 — Foundation.** Phase 2 must not begin until the remaining Phase 1 acceptance checks are completed.

## Phase 1 — Foundation

### Implemented
- [x] TanStack Start/Router application shell and responsive navigation
- [x] Dashboard with live local counts and upcoming examinations
- [x] Academic levels, academic years, subjects, chapters and topics CRUD
- [x] Learning objectives and prerequisite links in topic detail
- [x] Reviewed plain-text syllabus outline import
- [x] Resource create/edit/archive and search
- [x] Examination create/edit/delete, date countdowns and search
- [x] Assessment component create/delete and exam-level configuration
- [x] Settings for time zone, date format and theme
- [x] Local Dexie/IndexedDB persistence, repository validation and live updates
- [x] JSON backup validation, restore planning, restore and explicit erase controls
- [x] Page-level search/filter for syllabus, examinations and resources
- [x] Production service-worker generation, guarded registration and app-shell warm-up
- [x] Domain tests and fake-IndexedDB repository tests
- [x] GitHub Actions for tests, type-check, formatting, lint, production build and offline-asset checks
- [x] Removed Lovable preview error telemetry from the application

### Final acceptance checks
- [ ] Confirm latest GitHub Actions run is green after the most recent privacy and PWA changes
- [ ] Browser smoke test: create/edit/archive records, navigate, refresh and confirm IndexedDB persistence
- [ ] Browser smoke test: export backup, restore into a clean browser profile, verify records and relationships
- [ ] Browser smoke test: erase local data and confirm empty state
- [ ] Verify offline reload after the service worker has installed and warmed the app shell
- [ ] Verify responsive behaviour and Nepali/mixed-language text rendering on a real device

**Phase 1 is not accepted until every final acceptance check above passes.** No deployment is required for acceptance.

## Phase 2 — Academic Intelligence
Mastery tracking across exposure, understanding, recall and application; dynamic planning; weakness radar; spaced revision; mistake journal and progress tracking.

## Phase 3 — Advanced Learning
Retrieval practice; past-paper intelligence; exam analysis; academic forecasting; focus tracking; academic history and daily briefing.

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
