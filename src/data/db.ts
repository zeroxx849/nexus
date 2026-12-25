/**
 * IndexedDB access (Dexie). Browser only: the database is opened lazily on first use
 * and never during server rendering, so no academic data can reach a server.
 *
 * Adding a schema version:
 *   1. Bump SCHEMA_VERSION in src/domain/schemas.ts and update the Zod models.
 *   2. Add `this.version(n).stores({...}).upgrade(tx => ...)` below. Never edit an
 *      existing version block.
 *   3. Add the matching step to MIGRATIONS in src/domain/backup.ts so older backup
 *      files still restore.
 */
import Dexie, { type Table } from "dexie";
import { SCHEMA_VERSION, type TableName, type TableRecords } from "@/domain/schemas";

export interface MetaRow {
  key: string;
  value: unknown;
}

export const DB_NAME = "nexus";

export class NexusDatabase extends Dexie {
  academicLevels!: Table<TableRecords["academicLevels"], string>;
  academicYears!: Table<TableRecords["academicYears"], string>;
  subjects!: Table<TableRecords["subjects"], string>;
  chapters!: Table<TableRecords["chapters"], string>;
  topics!: Table<TableRecords["topics"], string>;
  learningObjectives!: Table<TableRecords["learningObjectives"], string>;
  prerequisiteLinks!: Table<TableRecords["prerequisiteLinks"], string>;
  resources!: Table<TableRecords["resources"], string>;
  examinations!: Table<TableRecords["examinations"], string>;
  assessmentComponents!: Table<TableRecords["assessmentComponents"], string>;
  masteryEvidence!: Table<TableRecords["masteryEvidence"], string>;
  revisionTasks!: Table<TableRecords["revisionTasks"], string>;
  revisionReviews!: Table<TableRecords["revisionReviews"], string>;
  mistakes!: Table<TableRecords["mistakes"], string>;
  studySessions!: Table<TableRecords["studySessions"], string>;
  retrievalPrompts!: Table<TableRecords["retrievalPrompts"], string>;
  retrievalAttempts!: Table<TableRecords["retrievalAttempts"], string>;
  pastPapers!: Table<TableRecords["pastPapers"], string>;
  paperQuestions!: Table<TableRecords["paperQuestions"], string>;
  examResults!: Table<TableRecords["examResults"], string>;
  focusSessions!: Table<TableRecords["focusSessions"], string>;
  meta!: Table<MetaRow, string>;

  constructor(name: string = DB_NAME) {
    super(name);
    this.version(1).stores({
      academicLevels: "id",
      academicYears: "id, levelId",
      subjects: "id, academicYearId",
      chapters: "id, subjectId",
      topics: "id, subjectId, chapterId",
      learningObjectives: "id, subjectId, topicId",
      prerequisiteLinks: "id, topicId, requiresTopicId",
      resources: "id, subjectId, chapterId, topicId",
      examinations: "id, academicYearId, startDate, *subjectIds",
      assessmentComponents: "id, examinationId, subjectId",
      meta: "key",
    });
    this.version(2).stores({
      academicLevels: "id",
      academicYears: "id, levelId",
      subjects: "id, academicYearId",
      chapters: "id, subjectId",
      topics: "id, subjectId, chapterId",
      learningObjectives: "id, subjectId, topicId",
      prerequisiteLinks: "id, topicId, requiresTopicId",
      resources: "id, subjectId, chapterId, topicId",
      examinations: "id, academicYearId, startDate, *subjectIds",
      assessmentComponents: "id, examinationId, subjectId",
      masteryEvidence: "id, topicId, objectiveId, dimension, occurredAt",
      meta: "key",
    }).upgrade((tx) => tx.table("meta").put({ key: "schemaVersion", value: SCHEMA_VERSION }));
    this.version(3).stores({
      academicLevels: "id", academicYears: "id, levelId", subjects: "id, academicYearId",
      chapters: "id, subjectId", topics: "id, subjectId, chapterId",
      learningObjectives: "id, subjectId, topicId", prerequisiteLinks: "id, topicId, requiresTopicId",
      resources: "id, subjectId, chapterId, topicId", examinations: "id, academicYearId, startDate, *subjectIds",
      assessmentComponents: "id, examinationId, subjectId",
      masteryEvidence: "id, topicId, objectiveId, dimension, occurredAt",
      revisionTasks: "id, topicId, objectiveId, dueAt, status",
      mistakes: "id, topicId, objectiveId, status, cause, followUpAt",
      studySessions: "id, topicId, plannedFor, status, priority",
      meta: "key",
    }).upgrade(async (tx) => {
      await tx.table("meta").put({ key: "schemaVersion", value: SCHEMA_VERSION });
    });
    this.version(4).stores({
      academicLevels: "id", academicYears: "id, levelId", subjects: "id, academicYearId",
      chapters: "id, subjectId", topics: "id, subjectId, chapterId",
      learningObjectives: "id, subjectId, topicId", prerequisiteLinks: "id, topicId, requiresTopicId",
      resources: "id, subjectId, chapterId, topicId", examinations: "id, academicYearId, startDate, *subjectIds",
      assessmentComponents: "id, examinationId, subjectId",
      masteryEvidence: "id, topicId, objectiveId, dimension, occurredAt",
      revisionTasks: "id, topicId, objectiveId, dueAt, status",
      revisionReviews: "id, revisionTaskId, topicId, reviewedAt, outcome",
      mistakes: "id, topicId, objectiveId, status, cause, followUpAt",
      studySessions: "id, topicId, plannedFor, status, priority",
      meta: "key",
    }).upgrade(async (tx) => {
      await tx.table("meta").put({ key: "schemaVersion", value: SCHEMA_VERSION });
    });
    this.version(5).stores({
      academicLevels: "id", academicYears: "id, levelId", subjects: "id, academicYearId",
      chapters: "id, subjectId", topics: "id, subjectId, chapterId",
      learningObjectives: "id, subjectId, topicId", prerequisiteLinks: "id, topicId, requiresTopicId",
      resources: "id, subjectId, chapterId, topicId", examinations: "id, academicYearId, startDate, *subjectIds",
      assessmentComponents: "id, examinationId, subjectId",
      masteryEvidence: "id, topicId, objectiveId, dimension, occurredAt",
      revisionTasks: "id, topicId, objectiveId, dueAt, status",
      revisionReviews: "id, revisionTaskId, topicId, reviewedAt, outcome",
      mistakes: "id, topicId, objectiveId, status, cause, followUpAt",
      studySessions: "id, topicId, plannedFor, status, priority",
      retrievalPrompts: "id, topicId, objectiveId, dueAt, status, promptType",
      retrievalAttempts: "id, promptId, topicId, objectiveId, attemptedAt, outcome",
      pastPapers: "id, subjectId, year, examinationKind, archivedAt",
      paperQuestions: "id, paperId, *topicIds, *objectiveIds, difficulty, questionType",
      meta: "key",
    }).upgrade(async (tx) => {
      await tx.table("meta").put({ key: "schemaVersion", value: SCHEMA_VERSION });
    });
    this.version(6).stores({
      academicLevels: "id", academicYears: "id, levelId", subjects: "id, academicYearId",
      chapters: "id, subjectId", topics: "id, subjectId, chapterId",
      learningObjectives: "id, subjectId, topicId", prerequisiteLinks: "id, topicId, requiresTopicId",
      resources: "id, subjectId, chapterId, topicId", examinations: "id, academicYearId, startDate, *subjectIds",
      assessmentComponents: "id, examinationId, subjectId",
      masteryEvidence: "id, topicId, objectiveId, dimension, occurredAt",
      revisionTasks: "id, topicId, objectiveId, dueAt, status",
      revisionReviews: "id, revisionTaskId, topicId, reviewedAt, outcome",
      mistakes: "id, topicId, objectiveId, status, cause, followUpAt",
      studySessions: "id, topicId, plannedFor, status, priority",
      retrievalPrompts: "id, topicId, objectiveId, dueAt, status, promptType",
      retrievalAttempts: "id, promptId, topicId, objectiveId, attemptedAt, outcome",
      pastPapers: "id, subjectId, year, examinationKind, archivedAt",
      paperQuestions: "id, paperId, *topicIds, *objectiveIds, difficulty, questionType",
      examResults: "id, examinationId, subjectId, componentId, satAt, *topicIds, *objectiveIds",
      focusSessions: "id, topicId, startedAt, endedAt, status",
      meta: "key",
    }).upgrade(async (tx) => {
      await tx.table("meta").put({ key: "schemaVersion", value: SCHEMA_VERSION });
    });
    this.on("populate", (tx) => {
      const now = new Date().toISOString();
      void tx.table("meta").bulkAdd([
        { key: "schemaVersion", value: SCHEMA_VERSION },
        { key: "createdAt", value: now },
      ]);
    });
  }

  records<K extends TableName>(name: K): Table<TableRecords[K], string> {
    return this.table(name);
  }
}

let instance: NexusDatabase | null = null;

export function getDb(): NexusDatabase {
  if (typeof indexedDB === "undefined") {
    throw new Error("Local storage (IndexedDB) is not available in this environment.");
  }
  instance ??= new NexusDatabase();
  return instance;
}

/** Test hook: point the app at a different database instance. */
export function setDbForTests(db: NexusDatabase | null): void {
  instance = db;
}