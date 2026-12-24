/**
 * Forward-compatible shapes for modules planned after Phase 1.
 *
 * These are type-only design notes: no table, form or screen uses them yet.
 * They follow the Phase 1 conventions (UUID ids, UTC ISO timestamps, `YYYY-MM-DD`
 * calendar dates, `null` for absent values) so later schema versions can add the
 * tables without reshaping existing records.
 */
interface FutureBase {
  id: string;
  createdAt: string;
  updatedAt: string;
}

/** Phase 2 - Study Planner / Focus Tracker. */
export interface StudySession extends FutureBase {
  subjectId: string | null;
  topicIds: string[];
  plannedStart: string | null;
  startedAt: string | null;
  endedAt: string | null;
  plannedMinutes: number | null;
  notes: string;
}

/** Phase 2 - Learning Intelligence. One observation, never an aggregate. */
export interface MasteryEvidence extends FutureBase {
  topicId: string;
  objectiveId: string | null;
  source: "self_rating" | "quiz" | "exam" | "past_paper";
  /** 0..1, as observed. Aggregates are always derived, never stored. */
  score: number;
  observedAt: string;
  sourceRecordId: string | null;
}

/** Phase 2 - Revision. */
export interface RevisionEvent extends FutureBase {
  topicId: string;
  dueDate: string;
  completedAt: string | null;
  intervalDays: number;
}

/** Phase 2 - Mistake Journal / Weakness Radar. */
export interface Mistake extends FutureBase {
  topicId: string | null;
  questionId: string | null;
  description: string;
  cause: string;
  correction: string;
  resolvedAt: string | null;
}

/** Phase 3 - Past Papers. */
export interface PastPaper extends FutureBase {
  subjectId: string;
  title: string;
  year: number | null;
  examinationId: string | null;
}

export interface Question extends FutureBase {
  pastPaperId: string | null;
  topicIds: string[];
  prompt: string;
  marks: number | null;
}

/** Phase 3 - Academic History. */
export interface AcademicMilestone extends FutureBase {
  academicYearId: string | null;
  title: string;
  date: string;
  notes: string;
}