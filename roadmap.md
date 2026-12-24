# Nexus Roadmap

**Current development target: Phase 2 — Academic Intelligence.** Phase 1 implementation and automated checks are complete; its browser-level acceptance checks remain open and must be completed before Phase 1 is formally accepted. Phase 2 development is proceeding on the separate `nexus-phase2` branch at the user's direction. This does not waive the Phase 1 acceptance gate.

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
**Status: Implementation in progress; automated and browser acceptance still pending.**

- [x] Mastery evidence foundation: record dated evidence across exposure, understanding, recall and application
- [x] Objective-level rollups and topic-level evidence history
- [x] Weakness radar with explainable signals, evidence confidence and prerequisite awareness
- [x] Adaptive daily planner with priorities, exam proximity, persistent capacity and manual session overrides
- [x] Spaced revision queue with outcome-based interval adjustment and manual scheduling
- [x] Mistake journal linked to topics and optional objectives, with cause, correction and follow-up dates
- [x] Progress views based on real recorded evidence, not fabricated percentages
- [ ] Complete unit/repository/workflow verification and browser acceptance; complete QA fixes surfaced by automated and browser verification

See [Phase 2 implementation plan](./docs/phase2-implementation-plan.md).


### Phase 2 acceptance checks
- [ ] Latest branch CI is green after all implementation changes.
- [ ] Browser test: record topic and objective evidence; confirm rollups and automatic revision scheduling.
- [ ] Browser test: rate revision outcomes; confirm intervals change and every review appears in history.
- [ ] Browser test: confirm Weakness Radar reasons match the underlying evidence, mistakes and prerequisites.
- [ ] Browser test: create, resolve and review a mistake with a follow-up date; confirm planner prioritisation.
- [ ] Browser test: generate and manually override study sessions; confirm capacity persists after refresh and completed/skipped sessions affect remaining time.
- [ ] Browser test: export and restore a schema v4 backup containing all Phase 2 records and relationships.
- [ ] Mobile layout and Nepali/mixed-language rendering verified on the target device.

**Phase 2 is not accepted until these checks pass.** The branch must remain separate from `main` until explicit merge approval.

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
