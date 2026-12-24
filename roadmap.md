# Nexus Roadmap

**Current phase: Phase 1 — Foundation.** Do not begin Phase 2 until the Phase 1 acceptance criteria are met.

## Phase 1 — Foundation

### Present in the codebase (not yet fully verified)
- [x] TanStack Start/Router application scaffold and shared shell
- [x] Core academic entity schemas and Dexie database tables
- [x] Repository and live-query helpers
- [x] Backup/restore and erase-data primitives
- [x] Assessment/date/prerequisite/syllabus parsing domain helpers
- [x] Initial routes and reusable form/UI components
- [x] GitHub Actions verification workflow definition

### Remaining work
- [ ] Implement a useful Dashboard with genuine empty states and real local data
- [ ] Implement Academic Brain CRUD: academic years, levels, subjects, chapters, topics, learning objectives, prerequisites and resources
- [ ] Implement Examinations CRUD, calendar/countdown and configurable assessment components
- [ ] Finish Resources and Settings, including data status, validated backup/restore and erase confirmation
- [ ] Complete global search and filtering
- [ ] Add robust schema migration and restore validation tests
- [ ] Add domain/repository tests with IndexedDB test setup
- [ ] Resolve any lint, TypeScript, test or production-build failures
- [ ] Verify browser persistence, refresh behaviour, backup/restore and erase flows
- [ ] Verify offline/PWA behaviour before claiming it works
- [ ] Replace this document and README status only when evidence supports completion

### Phase 1 acceptance gate
Phase 1 is complete only when every core workflow works against local IndexedDB, no fake/sample academic records are shown, backup/restore and erase are tested, all automated checks pass, and a real browser smoke test is recorded. No deployment is required.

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
- Do not advance phases by relabeling unfinished work as complete.
