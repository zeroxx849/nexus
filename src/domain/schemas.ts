/**
 * Domain models for Nexus (schema version 6).
 *
 * Conventions:
 * - `id` is a stable UUID generated on the device.
 * - `createdAt` / `updatedAt` / `archivedAt` are canonical UTC ISO-8601 timestamps.
 * - Calendar dates (exam day, year start) are Gregorian `YYYY-MM-DD` strings with no
 *   time zone. They are never stored locale-formatted, so a Bikram Sambat display
 *   layer can be added later without touching stored data.
 * - Optional values are stored as `null`, never as missing keys.
 */
import { z } from "zod";

export const SCHEMA_VERSION = 6;

const timestamp = z.iso.datetime({ offset: true });

export function isValidIsoDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

const isoDate = z.string().refine(isValidIsoDate, "Enter a valid date");
const idRef = z.uuid();
const name = (label: string, max = 200) =>
  z.string().trim().min(1, `${label} is required`).max(max, `${label} is too long`);
const text = (max = 20000) => z.string().max(max, "Text is too long");
const order = z.number().int().min(0).max(100000);

const base = { id: z.uuid(), createdAt: timestamp, updatedAt: timestamp };
const archivable = { archivedAt: timestamp.nullable() };

// ---------- Academic level ----------
const levelFields = z.object({
  name: name("Name"),
  description: text(2000),
});
export const AcademicLevelInput = levelFields;
export const AcademicLevel = levelFields.extend({ ...base, ...archivable });

// ---------- Academic year ----------
const yearFields = z.object({
  name: name("Name"),
  levelId: idRef.nullable(),
  startDate: isoDate.nullable(),
  endDate: isoDate.nullable(),
  notes: text(5000),
});
const yearDates = (v: { startDate: string | null; endDate: string | null }) =>
  !v.startDate || !v.endDate || v.endDate >= v.startDate;
const yearDatesMsg = { message: "End date cannot be before the start date", path: ["endDate"] };
export const AcademicYearInput = yearFields.refine(yearDates, yearDatesMsg);
export const AcademicYear = yearFields
  .extend({ ...base, ...archivable })
  .refine(yearDates, yearDatesMsg);

// ---------- Subject ----------
const subjectFields = z.object({
  academicYearId: idRef,
  name: name("Name"),
  code: z.string().trim().max(40, "Code is too long"),
  description: text(5000),
});
export const SubjectInput = subjectFields;
export const Subject = subjectFields.extend({ ...base, ...archivable });

// ---------- Chapter ----------
const chapterFields = z.object({
  subjectId: idRef,
  title: name("Title", 300),
  description: text(5000),
  order,
});
export const ChapterInput = chapterFields;
export const Chapter = chapterFields.extend({ ...base, ...archivable });

// ---------- Topic ----------
const topicFields = z.object({
  subjectId: idRef,
  chapterId: idRef,
  title: name("Title", 300),
  notes: text(),
  order,
});
export const TopicInput = topicFields;
export const Topic = topicFields.extend({ ...base, ...archivable });

// ---------- Learning objective ----------
const objectiveFields = z.object({
  subjectId: idRef,
  topicId: idRef,
  text: name("Objective", 1000),
  order,
});
export const LearningObjectiveInput = objectiveFields;
export const LearningObjective = objectiveFields.extend({ ...base, ...archivable });

// ---------- Prerequisite link: `topicId` requires `requiresTopicId` ----------
const prerequisiteFields = z.object({
  topicId: idRef,
  requiresTopicId: idRef,
  note: text(1000),
});
const notSelf = (v: { topicId: string; requiresTopicId: string }) =>
  v.topicId !== v.requiresTopicId;
const notSelfMsg = { message: "A topic cannot require itself", path: ["requiresTopicId"] };
export const PrerequisiteLinkInput = prerequisiteFields.refine(notSelf, notSelfMsg);
export const PrerequisiteLink = prerequisiteFields.extend(base).refine(notSelf, notSelfMsg);

// ---------- Resource ----------
export const RESOURCE_KINDS = ["book", "notes", "video", "website", "document", "other"] as const;
export const RESOURCE_KIND_LABELS: Record<(typeof RESOURCE_KINDS)[number], string> = {
  book: "Book",
  notes: "Notes",
  video: "Video",
  website: "Website",
  document: "Document",
  other: "Other",
};
const resourceFields = z.object({
  title: name("Title", 300),
  kind: z.enum(RESOURCE_KINDS),
  url: z
    .string()
    .trim()
    .max(2000)
    .refine((v) => v === "" || /^https?:\/\/\S+$/i.test(v), "Enter a link starting with http:// or https://"),
  location: z.string().trim().max(500, "Location is too long"),
  notes: text(5000),
  subjectId: idRef.nullable(),
  chapterId: idRef.nullable(),
  topicId: idRef.nullable(),
});
export const ResourceInput = resourceFields;
export const Resource = resourceFields.extend({ ...base, ...archivable });

// ---------- Examination ----------
export const EXAM_KINDS = [
  "unit_test",
  "terminal",
  "pre_board",
  "board",
  "practical",
  "entrance",
  "other",
] as const;
export const EXAM_KIND_LABELS: Record<(typeof EXAM_KINDS)[number], string> = {
  unit_test: "Unit test",
  terminal: "Terminal exam",
  pre_board: "Pre-board exam",
  board: "Board exam",
  practical: "Practical exam",
  entrance: "Entrance exam",
  other: "Other",
};
export const RESULT_SCALES = ["marks", "percentage", "gpa", "letter"] as const;
export const RESULT_SCALE_LABELS: Record<(typeof RESULT_SCALES)[number], string> = {
  marks: "Marks",
  percentage: "Percentage",
  gpa: "GPA",
  letter: "Letter grade",
};
const examFields = z.object({
  title: name("Title", 300),
  kind: z.enum(EXAM_KINDS),
  academicYearId: idRef.nullable(),
  subjectIds: z.array(idRef).max(200),
  startDate: isoDate,
  endDate: isoDate.nullable(),
  startTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Enter a time such as 10:30")
    .nullable(),
  location: z.string().trim().max(300, "Location is too long"),
  resultScale: z.enum(RESULT_SCALES),
  passPercentage: z
    .number()
    .min(0, "Pass percentage cannot be negative")
    .max(100, "Pass percentage cannot exceed 100")
    .nullable(),
  preparationNotes: text(),
});
const examDates = (v: { startDate: string; endDate: string | null }) =>
  !v.endDate || v.endDate >= v.startDate;
const examDatesMsg = { message: "End date cannot be before the start date", path: ["endDate"] };
export const ExaminationInput = examFields.refine(examDates, examDatesMsg);
export const Examination = examFields.extend(base).refine(examDates, examDatesMsg);

// ---------- Assessment component ----------
const componentFields = z.object({
  examinationId: idRef,
  subjectId: idRef.nullable(),
  name: name("Name"),
  maxMarks: z.number().positive("Full marks must be more than 0").max(100000),
  passMarks: z.number().min(0, "Pass marks cannot be negative").nullable(),
  weightPercent: z
    .number()
    .min(0, "Weight cannot be negative")
    .max(100, "Weight cannot exceed 100")
    .nullable(),
  order,
});
const passWithinMax = (v: { maxMarks: number; passMarks: number | null }) =>
  v.passMarks === null || v.passMarks <= v.maxMarks;
const passWithinMaxMsg = { message: "Pass marks cannot exceed full marks", path: ["passMarks"] };
export const AssessmentComponentInput = componentFields.refine(passWithinMax, passWithinMaxMsg);
export const AssessmentComponent = componentFields
  .extend(base)
  .refine(passWithinMax, passWithinMaxMsg);


// ---------- Mastery evidence ----------
// Each event is a dated observation, not a permanent judgement about the student.
export const MASTERY_DIMENSIONS = ["exposure", "understanding", "recall", "application"] as const;
export type MasteryDimension = (typeof MASTERY_DIMENSIONS)[number];
export const MASTERY_DIMENSION_LABELS: Record<(typeof MASTERY_DIMENSIONS)[number], string> = {
  exposure: "Exposure",
  understanding: "Understanding",
  recall: "Recall",
  application: "Application",
};
export const MASTERY_EVIDENCE_TYPES = [
  "lesson", "reading", "self_explanation", "closed_book_recall", "practice_question", "exam_question", "teaching", "other",
] as const;
const masteryEvidenceFields = z.object({
  topicId: idRef,
  objectiveId: idRef.nullable(),
  dimension: z.enum(MASTERY_DIMENSIONS),
  level: z.number().int().min(0).max(4),
  evidenceType: z.enum(MASTERY_EVIDENCE_TYPES),
  occurredAt: timestamp,
  notes: text(5000),
});
export const MasteryEvidenceInput = masteryEvidenceFields;
export const MasteryEvidence = masteryEvidenceFields.extend(base);


 
// ---------- Phase 2: revision, mistakes and study planning ----------
export const REVISION_OUTCOMES = ["again", "hard", "good", "easy"] as const;
export const RevisionTask = z.object({
  id: z.uuid(), topicId: idRef, objectiveId: idRef.nullable(),
  dueAt: timestamp, intervalDays: z.number().int().min(0).max(3650),
  status: z.enum(["due", "completed", "snoozed"]),
  outcome: z.enum(REVISION_OUTCOMES).nullable(), lastReviewedAt: timestamp.nullable(),
  notes: text(5000), createdAt: timestamp, updatedAt: timestamp,
});
export const RevisionTaskInput = RevisionTask.omit({id:true,createdAt:true,updatedAt:true});
export type RevisionTask = z.infer<typeof RevisionTask>;
export type RevisionTaskInput = z.infer<typeof RevisionTaskInput>;

export const RevisionReview = z.object({
  id:z.uuid(), revisionTaskId:idRef, topicId:idRef, outcome:z.enum(REVISION_OUTCOMES),
  intervalDays:z.number().int().min(1).max(3650), reviewedAt:timestamp, notes:text(2000),
  createdAt:timestamp, updatedAt:timestamp,
});
export const RevisionReviewInput = RevisionReview.omit({id:true,createdAt:true,updatedAt:true});
export type RevisionReview = z.infer<typeof RevisionReview>;
export type RevisionReviewInput = z.infer<typeof RevisionReviewInput>;

export const MISTAKE_CAUSES = ["concept_gap","recall_gap","careless_error","misread_question","method_error","time_pressure","other"] as const;
export const MistakeRecord = z.object({
  id:z.uuid(), topicId:idRef, objectiveId:idRef.nullable(), title:name("Mistake",300),
  description:text(5000), cause:z.enum(MISTAKE_CAUSES), correction:text(5000),
  status:z.enum(["open","resolved"]), followUpAt:timestamp.nullable(),
  createdAt:timestamp, updatedAt:timestamp,
});
export const MistakeRecordInput = MistakeRecord.omit({id:true,createdAt:true,updatedAt:true});
export type MistakeRecord = z.infer<typeof MistakeRecord>;
export type MistakeRecordInput = z.infer<typeof MistakeRecordInput>;

export const StudySession = z.object({
  id:z.uuid(), topicId:idRef, plannedFor:isoDate, minutes:z.number().int().min(5).max(600),
  priority:z.enum(["low","normal","high"]), status:z.enum(["planned","completed","skipped"]),
  notes:text(2000), createdAt:timestamp, updatedAt:timestamp,
});
export const StudySessionInput = StudySession.omit({id:true,createdAt:true,updatedAt:true});
export type StudySession = z.infer<typeof StudySession>;
export type StudySessionInput = z.infer<typeof StudySessionInput>;


// ---------- Phase 3: retrieval practice and past-paper intelligence ----------
export const RETRIEVAL_PROMPT_TYPES = ["free_recall", "explain", "compare", "apply", "worked_method"] as const;
export const RETRIEVAL_OUTCOMES = ["again", "hard", "good", "easy"] as const;
const retrievalPromptFields = z.object({
  topicId: idRef,
  objectiveId: idRef.nullable(),
  title: name("Prompt title", 300),
  prompt: name("Prompt", 10000),
  referenceAnswer: text(10000),
  promptType: z.enum(RETRIEVAL_PROMPT_TYPES),
  intervalDays: z.number().int().min(0).max(3650),
  dueAt: timestamp,
  lastAttemptAt: timestamp.nullable(),
  lastOutcome: z.enum(RETRIEVAL_OUTCOMES).nullable(),
  status: z.enum(["active", "archived"]),
});
export const RetrievalPromptInput = retrievalPromptFields;
export const RetrievalPrompt = retrievalPromptFields.extend(base);
export type RetrievalPrompt = z.infer<typeof RetrievalPrompt>;
export type RetrievalPromptInput = z.infer<typeof RetrievalPromptInput>;

const retrievalAttemptFields = z.object({
  promptId: idRef,
  topicId: idRef,
  objectiveId: idRef.nullable(),
  attemptedAt: timestamp,
  answer: text(10000),
  confidence: z.number().int().min(1).max(5),
  outcome: z.enum(RETRIEVAL_OUTCOMES),
  notes: text(5000),
  intervalDays: z.number().int().min(1).max(3650),
});
export const RetrievalAttemptInput = retrievalAttemptFields.omit({ intervalDays: true });
export const RetrievalAttempt = retrievalAttemptFields.extend(base);
export type RetrievalAttempt = z.infer<typeof RetrievalAttempt>;
export type RetrievalAttemptInput = z.infer<typeof RetrievalAttemptInput>;

const pastPaperFields = z.object({
  subjectId: idRef,
  title: name("Paper title", 300),
  examinationKind: z.enum(EXAM_KINDS),
  year: z.number().int().min(1900).max(2200),
  session: z.string().trim().max(100),
  paperCode: z.string().trim().max(100),
  sourceUrl: z.string().trim().max(2000).refine(v => v === "" || /^https?:\/\/\S+$/i.test(v), "Enter a valid http(s) link"),
  notes: text(5000),
  archivedAt: timestamp.nullable(),
});
export const PastPaperInput = pastPaperFields;
export const PastPaper = pastPaperFields.extend(base);
export type PastPaper = z.infer<typeof PastPaper>;
export type PastPaperInput = z.infer<typeof PastPaperInput>;

const paperQuestionFields = z.object({
  paperId: idRef,
  questionNumber: name("Question number", 40),
  subQuestion: z.string().trim().max(40),
  prompt: name("Question text", 10000),
  marks: z.number().positive().max(100000).nullable(),
  difficulty: z.enum(["unrated", "introductory", "standard", "challenging"]),
  questionType: z.enum(["short_answer", "long_answer", "numerical", "case_study", "multiple_choice", "practical", "other"]),
  topicIds: z.array(idRef).max(100),
  objectiveIds: z.array(idRef).max(200),
  notes: text(5000),
});
export const PaperQuestionInput = paperQuestionFields;
export const PaperQuestion = paperQuestionFields.extend(base);
export type PaperQuestion = z.infer<typeof PaperQuestion>;
export type PaperQuestionInput = z.infer<typeof PaperQuestionInput>;

// ---------- Phase 3: exam outcomes and focus records ----------
const examResultFields = z.object({
  examinationId: idRef,
  subjectId: idRef,
  componentId: idRef.nullable(),
  satAt: timestamp,
  marksAwarded: z.number().min(0).max(100000).nullable(),
  maxMarks: z.number().positive().max(100000).nullable(),
  grade: z.string().trim().max(40),
  topicIds: z.array(idRef).max(100),
  objectiveIds: z.array(idRef).max(200),
  notes: text(5000),
}).refine((value) => (value.marksAwarded === null) === (value.maxMarks === null), {
  message: "Enter both marks awarded and full marks, or leave both blank.",
  path: ["maxMarks"],
}).refine((value) => value.marksAwarded === null || value.marksAwarded <= (value.maxMarks ?? 0), {
  message: "Marks awarded cannot exceed full marks.",
  path: ["marksAwarded"],
});
export const ExamResultInput = examResultFields;
export const ExamResult = examResultFields.extend(base);
export type ExamResult = z.infer<typeof ExamResult>;
export type ExamResultInput = z.infer<typeof ExamResultInput>;

const focusSessionFields = z.object({
  topicId: idRef.nullable(),
  plannedMinutes: z.number().int().min(1).max(600),
  startedAt: timestamp,
  endedAt: timestamp.nullable(),
  actualMinutes: z.number().int().min(0).max(525600).nullable(),
  interruptionCount: z.number().int().min(0).max(10000),
  notes: text(5000),
  status: z.enum(["active", "completed", "abandoned"]),
}).refine((value) => value.status === "active"
  ? value.endedAt === null && value.actualMinutes === null
  : value.endedAt !== null && value.actualMinutes !== null, {
  message: "Active sessions have no end time; finished sessions require an end time and duration.",
  path: ["status"],
});
export const FocusSessionInput = focusSessionFields;
export const FocusSession = focusSessionFields.extend(base);
export type FocusSession = z.infer<typeof FocusSession>;
export type FocusSessionInput = z.infer<typeof FocusSessionInput>;

// ---------- Settings ----------
export const DATE_FORMATS = ["d MMM yyyy", "yyyy-MM-dd", "dd/MM/yyyy"] as const;
export const THEMES = ["system", "light", "dark"] as const;
export const NUMBER_SYSTEMS = ["latn", "deva"] as const;
export const Settings = z.object({
  timeZone: z.string().min(1),
  dateFormat: z.enum(DATE_FORMATS),
  /** Display digits only; stored values remain canonical ASCII/Gregorian data. */
  numberSystem: z.enum(NUMBER_SYSTEMS).default("latn"),
  /** Display calendar. Stored dates are always Gregorian; "bs" is reserved for later. */
  calendar: z.enum(["gregorian"]),
  theme: z.enum(THEMES),
  /** Daily planning capacity is a portable preference and belongs in backups. */
  dailyStudyCapacityMinutes: z.number().int().min(0).max(720).default(120),
});
export const DEFAULT_SETTINGS: Settings = {
  timeZone: "Asia/Kathmandu",
  dateFormat: "d MMM yyyy",
  numberSystem: "latn",
  calendar: "gregorian",
  theme: "light",
  dailyStudyCapacityMinutes: 120,
};

// ---------- Types ----------
export type AcademicLevel = z.infer<typeof AcademicLevel>;
export type AcademicLevelInput = z.infer<typeof AcademicLevelInput>;
export type AcademicYear = z.infer<typeof AcademicYear>;
export type AcademicYearInput = z.infer<typeof AcademicYearInput>;
export type Subject = z.infer<typeof Subject>;
export type SubjectInput = z.infer<typeof SubjectInput>;
export type Chapter = z.infer<typeof Chapter>;
export type ChapterInput = z.infer<typeof ChapterInput>;
export type Topic = z.infer<typeof Topic>;
export type TopicInput = z.infer<typeof TopicInput>;
export type LearningObjective = z.infer<typeof LearningObjective>;
export type LearningObjectiveInput = z.infer<typeof LearningObjectiveInput>;
export type PrerequisiteLink = z.infer<typeof PrerequisiteLink>;
export type PrerequisiteLinkInput = z.infer<typeof PrerequisiteLinkInput>;
export type Resource = z.infer<typeof Resource>;
export type ResourceInput = z.infer<typeof ResourceInput>;
export type Examination = z.infer<typeof Examination>;
export type ExaminationInput = z.infer<typeof ExaminationInput>;
export type AssessmentComponent = z.infer<typeof AssessmentComponent>;
export type AssessmentComponentInput = z.infer<typeof AssessmentComponentInput>;
export type Settings = z.infer<typeof Settings>;
export type MasteryEvidence = z.infer<typeof MasteryEvidence>;
export type MasteryEvidenceInput = z.infer<typeof MasteryEvidenceInput>;

/** Every academic-data table, in dependency order (parents first). */
export const TABLE_NAMES = [
  "academicLevels",
  "academicYears",
  "subjects",
  "chapters",
  "topics",
  "learningObjectives",
  "prerequisiteLinks",
  "resources",
  "examinations",
  "assessmentComponents",
  "masteryEvidence",
  "revisionTasks",
  "revisionReviews",
  "mistakes",
  "studySessions",
  "retrievalPrompts",
  "retrievalAttempts",
  "pastPapers",
  "paperQuestions",
  "examResults",
  "focusSessions",
] as const;
export type TableName = (typeof TABLE_NAMES)[number];

export interface TableRecords {
  academicLevels: AcademicLevel;
  academicYears: AcademicYear;
  subjects: Subject;
  chapters: Chapter;
  topics: Topic;
  learningObjectives: LearningObjective;
  prerequisiteLinks: PrerequisiteLink;
  resources: Resource;
  examinations: Examination;
  assessmentComponents: AssessmentComponent;
  masteryEvidence: MasteryEvidence;
  revisionTasks: RevisionTask;
  revisionReviews: RevisionReview;
  mistakes: MistakeRecord;
  studySessions: StudySession;
  retrievalPrompts: RetrievalPrompt;
  retrievalAttempts: RetrievalAttempt;
  pastPapers: PastPaper;
  paperQuestions: PaperQuestion;
  examResults: ExamResult;
  focusSessions: FocusSession;
}
export type DataSet = { [K in TableName]: TableRecords[K][] };

export const RECORD_SCHEMAS: { [K in TableName]: z.ZodType<TableRecords[K]> } = {
  academicLevels: AcademicLevel,
  academicYears: AcademicYear,
  subjects: Subject,
  chapters: Chapter,
  topics: Topic,
  learningObjectives: LearningObjective,
  prerequisiteLinks: PrerequisiteLink,
  resources: Resource,
  examinations: Examination,
  assessmentComponents: AssessmentComponent,
  masteryEvidence: MasteryEvidence,
  revisionTasks: RevisionTask,
  revisionReviews: RevisionReview,
  mistakes: MistakeRecord,
  studySessions: StudySession,
  retrievalPrompts: RetrievalPrompt,
  retrievalAttempts: RetrievalAttempt,
  pastPapers: PastPaper,
  paperQuestions: PaperQuestion,
  examResults: ExamResult,
  focusSessions: FocusSession,
};

export const TABLE_LABELS: Record<TableName, string> = {
  academicLevels: "Academic levels",
  academicYears: "Academic years",
  subjects: "Subjects",
  chapters: "Chapters",
  topics: "Topics",
  learningObjectives: "Learning objectives",
  prerequisiteLinks: "Prerequisite links",
  resources: "Resources",
  examinations: "Examinations",
  assessmentComponents: "Assessment components",
  masteryEvidence: "Mastery evidence",
  revisionTasks: "Revision tasks",
  revisionReviews: "Revision history",
  mistakes: "Mistake journal",
  studySessions: "Study sessions",
  retrievalPrompts: "Retrieval prompts",
  retrievalAttempts: "Retrieval attempts",
  pastPapers: "Past papers",
  paperQuestions: "Past-paper questions",
  examResults: "Exam results",
  focusSessions: "Focus sessions",
};

export function emptyDataSet(): DataSet {
  return {
    academicLevels: [],
    academicYears: [],
    subjects: [],
    chapters: [],
    topics: [],
    learningObjectives: [],
    prerequisiteLinks: [],
    resources: [],
    examinations: [],
    assessmentComponents: [],
    masteryEvidence: [],
    revisionTasks: [], revisionReviews: [], mistakes: [], studySessions: [],
    retrievalPrompts: [], retrievalAttempts: [], pastPapers: [], paperQuestions: [],
    examResults: [], focusSessions: [],
  };
}

/** Foreign keys per table, used to report dangling references in backups. */
export const REFERENCES: { [K in TableName]: { field: string; table: TableName; many?: true }[] } = {
  academicLevels: [],
  academicYears: [{ field: "levelId", table: "academicLevels" }],
  subjects: [{ field: "academicYearId", table: "academicYears" }],
  chapters: [{ field: "subjectId", table: "subjects" }],
  topics: [
    { field: "subjectId", table: "subjects" },
    { field: "chapterId", table: "chapters" },
  ],
  learningObjectives: [
    { field: "subjectId", table: "subjects" },
    { field: "topicId", table: "topics" },
  ],
  prerequisiteLinks: [
    { field: "topicId", table: "topics" },
    { field: "requiresTopicId", table: "topics" },
  ],
  resources: [
    { field: "subjectId", table: "subjects" },
    { field: "chapterId", table: "chapters" },
    { field: "topicId", table: "topics" },
  ],
  examinations: [
    { field: "academicYearId", table: "academicYears" },
    { field: "subjectIds", table: "subjects", many: true },
  ],
  assessmentComponents: [
    { field: "examinationId", table: "examinations" },
    { field: "subjectId", table: "subjects" },
  ],
  masteryEvidence: [
    { field: "topicId", table: "topics" },
    { field: "objectiveId", table: "learningObjectives" },
  ],
  revisionTasks: [{field:"topicId",table:"topics"},{field:"objectiveId",table:"learningObjectives"}],
  revisionReviews: [{field:"revisionTaskId",table:"revisionTasks"},{field:"topicId",table:"topics"}],
  mistakes: [{field:"topicId",table:"topics"},{field:"objectiveId",table:"learningObjectives"}],
  studySessions: [{field:"topicId",table:"topics"}],
  retrievalPrompts: [{field:"topicId",table:"topics"},{field:"objectiveId",table:"learningObjectives"}],
  retrievalAttempts: [{field:"promptId",table:"retrievalPrompts"},{field:"topicId",table:"topics"},{field:"objectiveId",table:"learningObjectives"}],
  pastPapers: [{field:"subjectId",table:"subjects"}],
  paperQuestions: [{field:"paperId",table:"pastPapers"},{field:"topicIds",table:"topics",many:true},{field:"objectiveIds",table:"learningObjectives",many:true}],
  examResults: [{field:"examinationId",table:"examinations"},{field:"subjectId",table:"subjects"},{field:"componentId",table:"assessmentComponents"},{field:"topicIds",table:"topics",many:true},{field:"objectiveIds",table:"learningObjectives",many:true}],
  focusSessions: [{field:"topicId",table:"topics"}],
};