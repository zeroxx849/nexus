# Nexus — Academic Intelligence

**Understand. Plan. Execute. Improve.**

Nexus is a private-by-design, local-first academic workspace for one student. It is built with TanStack Start/Router, React and TypeScript. Academic records are stored in the browser using Dexie/IndexedDB; there is no hosted academic database or account system.

## Phase 1 implementation

The Phase 1 application includes:
- Dashboard with real local record counts and upcoming examinations
- Academic Brain: academic levels, years, subjects, chapters, topics, learning objectives and prerequisite links
- Reviewed syllabus outline import from pasted or uploaded plain text
- Examination creation, editing, deletion, countdowns and configurable assessment components
- Study resource library with create/edit/archive and local search
- Search/filter controls for syllabus, examinations and resources
- Settings for time zone, date format and theme
- Validated JSON backup/restore and explicit local-data erasure
- Local-first Dexie repositories, Zod validation and live IndexedDB updates
- Production service worker generation and guarded registration for offline app-shell caching

No sample academic records are seeded. The interface uses genuine empty states.

## Verification

GitHub Actions runs:
- Domain and repository tests (including fake IndexedDB CRUD and relationship checks)
- TypeScript type-check
- Prettier formatting
- ESLint
- Production build
- Checks that the generated service worker, manifest and app icon exist

See [GitHub Actions](https://github.com/zeroxx849/nexus/actions) for the latest run. Automated checks do not replace a real browser smoke test. Browser-level persistence, backup/restore, erase and offline behaviour still require final manual verification before Phase 1 is declared accepted.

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

See [roadmap.md](./roadmap.md) for the phase status and acceptance gate.
