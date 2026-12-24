# Nexus — Academic Intelligence

**Understand. Plan. Execute. Improve.**

Nexus is a private-by-design, local-first academic workspace for one student. It is being built in phases, with academic records stored in the browser rather than a hosted application database.

## Current implementation

The project uses TanStack Start and TanStack Router with React and TypeScript. Dexie/IndexedDB is the intended local persistence layer; Zod is used for data validation.

The current Phase 1 source includes:
- Initial app shell and route structure
- Academic data schemas and IndexedDB database/repository layer
- Backup/restore and erase-data operations
- Syllabus parsing and assessment/date domain helpers
- Shared UI components and initial route placeholders
- A GitHub Actions workflow intended to run tests, type-checking, linting and a production build

**Important:** Phase 1 is not complete yet. The dashboard, syllabus and examination workflows still need implementation and browser verification. The verification workflow has been added but has not yet produced a successful run. Do not treat the app as production-ready or assume offline behaviour is verified.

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
bun run lint
bun run build
```

## Data and privacy principles

- Academic records belong in IndexedDB on the user's device.
- No hosted academic database, account system, analytics, advertising, or paid AI API is part of the current scope.
- Backups are explicit user-initiated JSON exports.
- Restores must be validated before data is changed.
- Never send academic records to an external AI service without an explicit user-approved export.

## Roadmap

See [roadmap.md](./roadmap.md) for phase status and acceptance criteria.
