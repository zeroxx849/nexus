# Phase 5 — Refinement & Reliability

**Branch:** `nexus-phase5`  
**Base:** Phase 4 verified commit `a3ffa1f432e4c7c50f629bf9e18720da572129a0`  
**Status:** Implementation complete; human acceptance pending  
**Release boundary:** no merge to `main` or production deployment without explicit user approval. Human acceptance is tracked in [the final acceptance checklist](./final-acceptance-checklist.md).

## Objective

Make Nexus dependable for daily academic use on a student's own device, including unreliable connectivity, limited storage, long-running sessions, and English/Nepali mixed-language content. Preserve the existing local-first architecture and warm-ivory visual identity.

## Workstreams

### 1. Data integrity and recovery
- Enforce the documented 25 MB backup size limit before parsing JSON.
- Validate backup envelope metadata and any declared record-count manifest.
- Improve restore preview with explicit invalid-record and unknown-table warnings.
- Preserve atomic restore semantics and add regression tests for malformed, oversized, truncated and inconsistent backups.
- Surface browser storage availability/usage estimates where supported; never imply that a browser estimate is a guarantee.
- Explain that browser storage can be evicted and recommend regular external JSON backups.

### 2. Offline/PWA reliability
- Replace the binary online/offline hint with an honest connectivity and offline-readiness status.
- Configure one explicit Workbox navigation cache shared with the app-shell warm-up routine; report service-worker support, registration, cache warm-up and unsupported/disabled states without claiming offline readiness prematurely.
- Allow a user-triggered retry when cache warm-up is incomplete.
- Add an explicit retry/prewarm action where it can be safely invoked.
- Keep previews and development environments from registering a service worker.
- Expand automated tests for warm-path coverage and status decisions.

### 3. Nepali and mixed-language usability
- Preserve UTF-8 throughout import, export, backup, search and forms.
- Improve Devanagari font fallback and line-height/wrapping for mixed English/Nepali text.
- Add an explicit Devanagari/Western digit preference for displayed dates; stored dates remain canonical Gregorian ISO dates.
- Do not claim Bikram Sambat conversion unless a verified conversion implementation and test dataset are included. Calendar conversion is a separate explicit feature, not a cosmetic formatting change.
- Test Nepali characters, combining marks, punctuation, and mixed-script search/display.

### 4. Performance and responsive refinement
- Audit production chunk output and identify avoidable shared-bundle weight.
- Lazy-load heavy visualisation/secondary workspace code where it measurably reduces initial payload.
- Reduce unnecessary re-renders and large-list work only where profiling or code inspection supports it.
- Refine narrow mobile layouts, touch targets, long labels and dense tables without changing the warm ivory/charcoal/brass design language.
- Respect reduced-motion preferences and keyboard navigation.

### 5. Automated quality gates and documentation
- Strengthen formatting CI so it detects committed formatting drift instead of silently rewriting files during verification.
- Add a strict Prettier check for newly introduced Phase 5 test source; retain the repository-wide formatting normalization pass for legacy source files until those files can be committed in a dedicated formatting change.
- Keep tests, type-check, lint, production build and offline asset checks green.
- Document storage limitations, backup cadence, offline behaviour, locale scope and recovery steps.

## Initial performance baseline

The first Phase 5 production build (CI run [#51740899520](https://github.com/zeroxx849/nexus/actions/runs/51740899520)) reports:
- Main client entry: **644.77 kB raw / 199.57 kB gzip** (latest complete build at Phase 5 audit commit `662100a91fde8a42f3c6eb7262e96255308651ac`).
- Route chunks are already split; the measured page chunks are approximately 6–30 kB raw each.
- Main stylesheet: **103.53 kB raw / 17.21 kB gzip**.

The raw entry exceeds Vite's default 500 kB warning threshold, but its gzip transfer size is materially smaller. Phase 5 will not hide the warning by raising the threshold. Further splitting will be based on chunk composition and dependency evidence rather than speculative manual chunk rules.

## Implementation order

1. Establish this plan and capture the Phase 4 baseline.
2. Harden backup parsing and restore reporting with focused tests.
3. Implement truthful storage and offline status surfaces.
4. Improve Nepali/mixed-language formatting and typography.
5. Audit and improve production bundle splitting and mobile layouts.
6. Strengthen CI and documentation.
7. Run the full automated suite and a final source-level audit.

## Acceptance criteria

Phase 5 is implementation-complete only when:
- Backup parsing rejects oversized and structurally inconsistent files before restore planning.
- Restore remains atomic and clearly reports records that will be skipped or unknown data that will be ignored.
- Storage and offline indicators report only capabilities actually detected; unsupported browser APIs degrade gracefully.
- English/Nepali mixed-script text remains readable and round-trips through JSON import/export without corruption.
- The numeral preference affects supported date display without changing stored academic dates.
- Production bundle output is reviewed and avoidable heavy code is split where practical, with measured build evidence.
- Mobile and keyboard usability regressions are covered by automated tests where feasible.
- CI passes on `nexus-phase5`.

Manual browser/device acceptance (real offline launch, persistence, backup/restore, erasure, responsive device inspection and Nepali rendering) remains intentionally deferred to the final QA milestone after all implementation phases.

## Completion record

**Phase 5 implementation is complete on `nexus-phase5`.** Final implementation commit: `f97c463d90a58cc073be60c5394c5e0cce574273`. GitHub Actions run [#51742005998](https://github.com/zeroxx849/nexus/actions/runs/51742005998) passed all 91 tests, TypeScript checking, the Phase 5 strict formatting gate, repository formatting normalization, ESLint, production build and offline-asset verification.

The source-level audit verified the shared Workbox navigation cache contract, preview-host service-worker guard, backup size/manifest checks, restore diagnostics, browser-storage safeguards, Devanagari display-only formatting and local-only data flow. Production output was reviewed: the main client entry is 644.77 kB raw / 199.57 kB gzip; route chunks are already split. No speculative manual chunk rules or warning-threshold increase were introduced.

Manual acceptance is intentionally still deferred: real offline launch, device persistence, backup/restore and erasure, mobile/keyboard interaction, and Nepali/mixed-script rendering must be verified on the target browser/device at the final QA milestone. No merge to `main` or production deployment was performed.


## Finalization update

The post-implementation polish pass is recorded on the current branch head. The latest verified application commit fixes active multi-day examination status in dashboard/schedule views and aligns browser/PWA theme metadata. The corresponding GitHub Actions run [#51744079302](https://github.com/zeroxx849/nexus/actions/runs/51744079302) passed the complete CI job. The formal human acceptance procedure is maintained in [the final acceptance checklist](./final-acceptance-checklist.md).
