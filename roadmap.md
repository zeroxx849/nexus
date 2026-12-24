# Nexus Phase 1 roadmap

Done (code written, not yet verified by tests or in the browser):
- Data models and validation, local database, repositories, backup/restore logic, syllabus text parser, countdown and assessment calculations
- App frame, navigation, design tokens, shared form/confirm dialogs, planned-module pages
- Syllabus forms, text-import review dialog and topic detail panel (not yet connected to a page)
- Offline worker configuration and install manifest (not yet built or verified)

Open:
- Pages: Dashboard, My Syllabus (list + subject detail), Examinations (list + detail + assessment components), Resources, Settings (data status, backup/restore, erase)
- Unit tests for domain and repositories; run tests and a production build
- Verify offline behaviour; README (architecture, schema, backup format, offline limits, setup)