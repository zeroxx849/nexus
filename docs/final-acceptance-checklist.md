# Final Acceptance & Release Readiness

**Project:** Nexus — Academic Intelligence  
**Implementation branch:** `nexus-phase5`  
**Scope:** Human acceptance only. This checklist does not authorize merging to `main`, publishing a release, or deploying production.

## Acceptance rules

- Record each check as **Pass**, **Fail**, or **Blocked**. Do not mark a check complete based only on source review or CI.
- Use a dedicated browser profile or clearly identified test records wherever possible.
- Before any restore or erase test, export a fresh JSON backup and verify that the file exists and has a plausible non-zero size.
- Never upload a real academic backup to a public issue, chat, or third-party service. Keep it local.
- If a check fails, record the exact screen, action, expected result, and actual result. Do not hide or silently work around data loss or corruption.
- Temporary Vercel preview hosts intentionally do not register the service worker. Do not use a temporary preview to claim offline/PWA acceptance.

## 1. Launch and navigation

- [ ] App opens without a runtime error or blank screen.
- [ ] Primary navigation reaches every workspace: Academic Brain, Study System, Learning Intelligence, Advanced Learning, Academic Insights, Intelligence Exchange, settings and dashboard.
- [ ] Browser refresh preserves the current local dataset and the app remains usable.
- [ ] Empty states are clear and no fabricated academic records appear.

## 2. Academic records and persistence

Using test records, create and edit representative subjects, chapters/topics, objectives, resources and examinations.

- [ ] Create and edit records; values remain correct after refresh.
- [ ] Archive and restore supported records; relationships remain intact.
- [ ] Search and filtering return expected records.
- [ ] Parent-child relationships prevent invalid orphan records.
- [ ] Exam components, date ranges and active multi-day examination status display correctly.

## 3. Academic Intelligence and Advanced Learning

- [ ] Add mastery evidence across the supported dimensions and verify topic/objective summaries.
- [ ] Complete a revision and verify the review history and next schedule.
- [ ] Create and resolve a mistake; verify its follow-up appears in the planner where applicable.
- [ ] Generate and adjust study sessions; verify capacity and completion state after refresh.
- [ ] Create retrieval attempts and verify their history and due queue.
- [ ] Add a past-paper question and verify its topic/objective mappings.
- [ ] Record an exam result and verify configured mark validation and coverage links.
- [ ] Start, interrupt and complete a focus session; verify its history after refresh.
- [ ] Confirm readiness information stays withheld until its documented minimum evidence requirements are met.
- [ ] Verify daily briefing and academic timeline entries link to the correct source records.

## 4. Backup, restore and data erasure

- [ ] Export a JSON backup and confirm it is saved locally.
- [ ] Restore that backup into a separate clean browser profile; verify record counts, settings and relationships.
- [ ] Verify invalid, oversized or structurally inconsistent backups are rejected with useful diagnostics and do not partially overwrite existing data.
- [ ] Verify older supported backup versions migrate successfully if a legacy fixture is available.
- [ ] Only after the backup and restore checks pass, test explicit local-data erasure in the dedicated test profile.
- [ ] Confirm the test profile returns to a genuine empty state after erasure.

**Safety gate:** Do not perform the erasure test in the primary profile unless its backup has been independently verified and the user deliberately intends to clear that profile.

## 5. Offline and PWA behaviour

Run this on a production-like origin that supports service workers; temporary Vercel preview URLs are intentionally excluded.

- [ ] Confirm the browser supports service workers and the app reports its actual registration state.
- [ ] Allow app-shell/cache warm-up to finish and confirm the UI reports readiness only after the required routes are cached.
- [ ] Close and reopen the app while offline; confirm the shell and warmed workspaces load.
- [ ] Confirm local academic records remain available offline and changes persist locally.
- [ ] Simulate incomplete warm-up and verify the retry action reports the resulting state accurately.
- [ ] Confirm unsupported browsers or blocked service workers produce an honest unsupported/limited state rather than a false ready status.

## 6. Mobile, keyboard and accessibility

- [ ] Inspect the dashboard and every major workspace at the target phone width.
- [ ] No horizontal overflow, clipped controls, unreadable dense tables or overlapping navigation.
- [ ] Touch targets are usable and dialogs/forms fit the screen and keyboard.
- [ ] Complete key flows using keyboard navigation; focus remains visible and logical.
- [ ] Reduced-motion preference is respected where motion is present.
- [ ] Labels, validation errors and status messages are understandable without relying on colour alone.

## 7. Nepali and mixed-language rendering

Use non-sensitive test strings, for example: `अध्याय २ — Business Studies`, `आर्थिक व्यवस्थापन / Financial Management`.

- [ ] Devanagari characters, punctuation and combining marks render without missing glyphs.
- [ ] Long mixed Nepali-English labels wrap without clipping.
- [ ] Search and form entry preserve Nepali text.
- [ ] JSON export and restore preserve mixed-script text exactly.
- [ ] Devanagari digit preference changes display only; stored academic dates remain canonical Gregorian ISO dates.
- [ ] Do not claim Bikram Sambat conversion unless separately implemented and verified.

## 8. Final decision

- [ ] All mandatory checks passed.
- [ ] Any failures are fixed and retested.
- [ ] Any blocked checks are explicitly documented and accepted as release limitations.
- [ ] User explicitly approves the next release action.

**Acceptance result:** Pending  
**Test device/browser:** Pending  
**Tester/date:** Pending  
**Known issues:** Pending

Passing this checklist is evidence for release readiness; it does not itself merge branches or deploy the application. Production release still requires explicit user approval.
