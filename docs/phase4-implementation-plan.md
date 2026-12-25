# Phase 4 — Nexus Intelligence Exchange

## Purpose

Provide a provider-neutral, user-controlled bridge between Nexus and external AI tools without adding an AI API, account, cloud database, telemetry, or background network transfer.

**The exchange is a file-and-clipboard workflow, not an AI connection.** Nexus prepares a scoped context package on-device. The user reviews it, downloads or copies it, and manually chooses whether to share it with an AI service. An AI response is imported as an untrusted proposal and reviewed inside Nexus.

## Non-negotiable privacy and safety rules

- No automatic upload, network request, provider SDK, API key, account, or paid AI API.
- No academic data leaves the device through Nexus.
- Export is always a deliberate user action after a scope and contents preview.
- Notes, mistake descriptions/corrections, retrieval answers, and other free-text fields are opt-in because they may contain sensitive information.
- A package contains only the selected academic scope and selected record categories.
- Imported content is untrusted data: strict size limits, schema validation, plain text only, no HTML/Markdown execution, no URLs opened automatically, no code execution, and no direct database writes.
- An imported response must reference the exact context package ID and only source record IDs present in that package.
- Import produces a reviewable report. Suggestions never alter syllabus, mastery, revision schedules, marks, or study sessions automatically. A separate user approval action may create only selected, topic-linked recommendations as planned study sessions, with a user-chosen date; this action is explicit, validated, and never triggered by import.
- No user-facing copy may imply that Nexus itself contacted an AI provider or generated the response.

## Deliverables

### 1. Context packaging
- Build a deterministic, versioned `nexus-context` JSON envelope distinct from the full-device backup format.
- Allow selection of subjects and record categories.
- Include only records connected to selected subjects, preserving meaningful relationships and stable record IDs.
- Offer optional free-text inclusion separately, default off.
- Include export timestamp, package ID, Nexus schema version, scope manifest, record counts, and a concise instruction block for an external AI assistant.
- Provide an accurate preview before download/copy, including record counts and whether free-text fields are included.

### 2. Exchange instructions
- Generate a provider-neutral prompt that tells an external AI assistant to:
  - treat supplied records as the source of truth;
  - distinguish evidence from inference;
  - cite supplied source record IDs;
  - state uncertainty and missing evidence;
  - avoid fabricating grades, mastery, dates, or syllabus facts;
  - return only the documented JSON response envelope.
- The prompt must not include credentials, provider endpoints, or automatic transfer instructions.

### 3. Structured response import
- Define a separate, versioned `nexus-intelligence-response` schema.
- Allow the user to reopen the exact previously exported `nexus-context` file after a reload, without silently persisting it in browser storage.
- Validate the reopened package's version, scope/table manifest, record counts, unique UUIDs, subject scope, and free-text inclusion flag.
- Validate package ID, source references, enums, lengths, array counts, and total file size.
- Reject unknown format versions and malformed or oversized payloads.
- Treat all response strings as plain text.
- Do not execute, render as HTML, open links, or apply imported suggestions to academic records.
- Show validation errors without partially accepting malformed records.

### 4. Review experience
- Dedicated Intelligence Exchange workspace.
- Subject/category scope selection, notes opt-in, preview, export, copy prompt, and import.
- Review imported summary, evidence-linked insights, confidence/uncertainty, and proposed study actions.
- Make it explicit that imported content is AI-generated external material and has not been verified by Nexus.
- Keep the existing warm ivory, restrained brass, minimal premium visual language.

### 5. Verification
- Unit tests for scope filtering, relationship closure, free-text exclusion, deterministic envelope shape, prompt generation, response schema validation, mismatched package IDs, unknown source references, oversized content, and malicious markup as inert text.
- Route/navigation tests and production build/CI.
- No manual device acceptance until final QA, consistent with the project-wide sequence.

## Implementation sequence

1. Establish the Phase 4 branch and this acceptance contract.
2. Implement pure domain schemas and deterministic context package builder.
3. Add scope-aware data retrieval and export/preview UI.
4. Implement response envelope parsing and source/package validation.
5. Add import review UI with no automatic academic-data writes.
6. Add regression tests, documentation, offline route warm-up, and run full CI.
7. Audit privacy boundaries, data minimisation, error handling, and mobile layout.

## Acceptance criteria

Phase 4 is implementation-complete only when the full user-controlled export → external AI (manual) → import → validation → review workflow is implemented and tested; all privacy rules above are enforced in code and UI; and CI passes on the Phase 4 branch. Device/browser acceptance remains deferred to final QA.

## Completion record

**Phase 4 implementation is complete on `nexus-phase4`.** The final verified implementation commit is `8702978b499c973fa7ac5ba41667fc41c3314178`. GitHub Actions run [#51737848449](https://github.com/zeroxx849/nexus/actions/runs/51737848449) passed all 80 tests, TypeScript checking, Prettier formatting, ESLint, production build and offline-asset verification. The source-level privacy review confirmed the exchange domain and route contain no network, browser-storage, or code-execution APIs. Manual browser/device acceptance remains deferred until Phase 5 final QA, as required by the project sequence.
