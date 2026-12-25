/**
 * Data-access layer. UI code talks to these repositories, never to Dexie tables
 * directly. Every write is validated with the domain's Zod schemas.
 */
import type { z } from "zod";
import {
  AcademicLevel,
  AcademicLevelInput,
  AcademicYear,
  AcademicYearInput,
  AssessmentComponent,
  AssessmentComponentInput,
  Chapter,
  ChapterInput,
  Examination,
  ExaminationInput,
  LearningObjective,
  LearningObjectiveInput,
  MasteryEvidence,
  MasteryEvidenceInput,
  RevisionTask, RevisionTaskInput, RevisionReview, RevisionReviewInput, MistakeRecord, MistakeRecordInput, StudySession, StudySessionInput,
  PrerequisiteLink,
  PrerequisiteLinkInput,
  Resource,
  ResourceInput,
  Subject,
  SubjectInput,
  TABLE_NAMES,
  Topic,
  TopicInput,
  emptyDataSet,
  type DataSet,
  type TableName,
  type TableRecords,
} from "@/domain/schemas";
import { prerequisiteProblem } from "@/domain/prerequisites";
import { groupOutline, type OutlineItem } from "@/domain/syllabus-parse";
import { getDb } from "./db";

export class ValidationError extends Error {
  constructor(
    message: string,
    readonly fieldErrors: Record<string, string> = {},
  ) {
    super(message);
    this.name = "ValidationError";
  }
}

export function toFieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "_form");
    out[key] ??= issue.message;
  }
  return out;
}

function parseOrThrow<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new ValidationError("Some fields need attention.", toFieldErrors(result.error));
  }
  return result.data;
}

export const newId = (): string => crypto.randomUUID();
const nowIso = (): string => new Date().toISOString();

function createRepository<K extends TableName, I extends object>(
  table: K,
  schema: z.ZodType<TableRecords[K]>,
  inputSchema: z.ZodType<I>,
  archivable: boolean,
) {
  type T = TableRecords[K];
  const tbl = () => getDb().records(table);
  return {
    list: (): Promise<T[]> => tbl().toArray(),
    get: (id: string): Promise<T | undefined> => tbl().get(id),
    async create(input: I): Promise<T> {
      const now = nowIso();
      const record = parseOrThrow(schema, {
        ...parseOrThrow(inputSchema, input),
        id: newId(),
        createdAt: now,
        updatedAt: now,
        ...(archivable ? { archivedAt: null } : {}),
      });
      await tbl().add(record);
      return record;
    },
    async update(id: string, input: I): Promise<T> {
      const existing = await tbl().get(id);
      if (!existing) throw new ValidationError("This record no longer exists.");
      const record = parseOrThrow(schema, {
        ...existing,
        ...parseOrThrow(inputSchema, input),
        updatedAt: nowIso(),
      });
      await tbl().put(record);
      return record;
    },
    /** Archive or restore. Archiving never deletes the record or its children. */
    async setArchived(id: string, archived: boolean): Promise<void> {
      if (!archivable) throw new Error(`${table} cannot be archived`);
      const existing = await tbl().get(id);
      if (!existing) throw new ValidationError("This record no longer exists.");
      const now = nowIso();
      await tbl().put({ ...existing, archivedAt: archived ? now : null, updatedAt: now });
    },
  };
}

export const levelsRepo = createRepository("academicLevels", AcademicLevel, AcademicLevelInput, true);
export const yearsRepo = createRepository("academicYears", AcademicYear, AcademicYearInput, true);
export const subjectsRepo = createRepository("subjects", Subject, SubjectInput, true);
export const chaptersRepo = createRepository("chapters", Chapter, ChapterInput, true);
export const topicsRepo = createRepository("topics", Topic, TopicInput, true);
export const objectivesRepo = createRepository(
  "learningObjectives",
  LearningObjective,
  LearningObjectiveInput,
  true,
);
export const resourcesRepo = createRepository("resources", Resource, ResourceInput, true);
const examsBase = createRepository("examinations", Examination, ExaminationInput, false);
const componentsBase = createRepository(
  "assessmentComponents",
  AssessmentComponent,
  AssessmentComponentInput,
  false,
);
const linksBase = createRepository(
  "prerequisiteLinks",
  PrerequisiteLink,
  PrerequisiteLinkInput,
  false,
);

export const examsRepo = {
  ...examsBase,
  /** Deletes the exam and the assessment components that belong only to it. */
  async remove(id: string): Promise<void> {
    const db = getDb();
    await db.transaction("rw", db.examinations, db.assessmentComponents, async () => {
      await db.assessmentComponents.where("examinationId").equals(id).delete();
      await db.examinations.delete(id);
    });
  },
};

export const componentsRepo = {
  ...componentsBase,
  remove: (id: string): Promise<void> => getDb().assessmentComponents.delete(id),
};

export const prerequisitesRepo = {
  list: linksBase.list,
  async create(input: PrerequisiteLinkInput): Promise<PrerequisiteLink> {
    const problem = prerequisiteProblem(
      await linksBase.list(),
      input.topicId,
      input.requiresTopicId,
    );
    if (problem) throw new ValidationError(problem, { requiresTopicId: problem });
    return linksBase.create(input);
  },
  remove: (id: string): Promise<void> => getDb().prerequisiteLinks.delete(id),
};


export const masteryEvidenceRepo = {
  async listForTopic(topicId: string): Promise<MasteryEvidence[]> {
    return getDb().masteryEvidence.where("topicId").equals(topicId).sortBy("occurredAt");
  },
  async list(): Promise<MasteryEvidence[]> {
    return getDb().masteryEvidence.orderBy("occurredAt").reverse().toArray();
  },
  async create(input: MasteryEvidenceInput): Promise<MasteryEvidence> {
    const db = getDb();
    const topic = await db.topics.get(input.topicId);
    if (!topic || topic.archivedAt) {
      throw new ValidationError("Choose an active topic before recording evidence.", { topicId: "Topic not found or archived." });
    }
    if (input.objectiveId) {
      const objective = await db.learningObjectives.get(input.objectiveId);
      if (!objective || objective.archivedAt || objective.topicId !== input.topicId) {
        throw new ValidationError("The learning objective must belong to the selected active topic.", { objectiveId: "Objective does not match this topic." });
      }
    }
    const now = nowIso();
    const record = parseOrThrow(MasteryEvidence, {
      ...parseOrThrow(MasteryEvidenceInput, input),
      id: newId(),
      createdAt: now,
      updatedAt: now,
    });
    const due = new Date(new Date(record.occurredAt).getTime() + 86400000).toISOString();
    await db.transaction("rw", db.masteryEvidence, db.revisionTasks, async () => {
      await db.masteryEvidence.add(record);
      const existing = await db.revisionTasks.where("topicId").equals(record.topicId)
        .filter((task) => task.objectiveId === record.objectiveId && task.status !== "completed")
        .first();
      if (existing) {
        // New evidence may bring a review forward, but must not erase a learner's
        // established interval or the historical result of their last review.
        const nextDueAt = existing.dueAt < due ? existing.dueAt : due;
        await db.revisionTasks.put({ ...existing, dueAt: nextDueAt, updatedAt: now });
      } else {
        const revision = parseOrThrow(RevisionTask, {
          id: newId(), topicId: record.topicId, objectiveId: record.objectiveId, dueAt: due,
          intervalDays: 1, status: "due", outcome: null, lastReviewedAt: null,
          notes: "Created from new learning evidence.", createdAt: now, updatedAt: now,
        });
        await db.revisionTasks.add(revision);
      }
    });
    return record;
  },
  async remove(id: string): Promise<void> {
    await getDb().masteryEvidence.delete(id);
  },
};

/** Saves a reviewed syllabus outline as chapters and topics in one transaction. */
export async function saveOutline(
  subjectId: string,
  items: OutlineItem[],
): Promise<{ chapters: number; topics: number }> {
  const db = getDb();
  const groups = groupOutline(items);
  let topicCount = 0;
  await db.transaction("rw", db.chapters, db.topics, async () => {
    const existing = await db.chapters.where("subjectId").equals(subjectId).toArray();
    let chapterOrder = existing.reduce((max, c) => Math.max(max, c.order), 0);
    const now = nowIso();
    const stamp = { createdAt: now, updatedAt: now, archivedAt: null };
    for (const group of groups) {
      chapterOrder += 1;
      const chapter = parseOrThrow(Chapter, {
        id: newId(),
        subjectId,
        title: group.title,
        description: "",
        order: chapterOrder,
        ...stamp,
      });
      await db.chapters.add(chapter);
      const topics = group.topics.map((title, index) =>
        parseOrThrow(Topic, {
          id: newId(),
          subjectId,
          chapterId: chapter.id,
          title,
          notes: "",
          order: index + 1,
          ...stamp,
        }),
      );
      topicCount += topics.length;
      await db.topics.bulkAdd(topics);
    }
  });
  return { chapters: groups.length, topics: topicCount };
}

export async function readAllData(): Promise<DataSet> {
  const db = getDb();
  const data = emptyDataSet();
  await db.transaction("r", TABLE_NAMES.map((t) => db.records(t)), async () => {
    for (const table of TABLE_NAMES) {
      (data[table] as unknown[]) = await db.records(table).toArray();
    }
  });
  return data;
}

export async function countAll(): Promise<Record<TableName, number>> {
  const db = getDb();
  const entries = await Promise.all(
    TABLE_NAMES.map(async (t) => [t, await db.records(t).count()] as const),
  );
  return Object.fromEntries(entries) as Record<TableName, number>;
}

/** Next position for a new chapter/topic/objective/component. */
export function nextOrder(items: { order: number }[]): number {
  return items.reduce((max, item) => Math.max(max, item.order), 0) + 1;
}
 
function createValidatedRepo<K extends "revisionTasks" | "revisionReviews" | "mistakes" | "studySessions", I extends object>(
  table: K, schema: z.ZodType<TableRecords[K]>, inputSchema: z.ZodType<I>,
) {
  const tbl = () => getDb().records(table);
  return {
    list: (): Promise<TableRecords[K][]> => tbl().toArray(),
    async create(input: I): Promise<TableRecords[K]> {
      const now = nowIso();
      const row = parseOrThrow(schema, { ...parseOrThrow(inputSchema,input), id:newId(), createdAt:now, updatedAt:now });
      await tbl().add(row);
      return row;
    },
    async update(id:string,input:I):Promise<TableRecords[K]> {
      const old=await tbl().get(id);
      if(!old) throw new ValidationError("This record no longer exists.");
      const row=parseOrThrow(schema,{...old,...parseOrThrow(inputSchema,input),updatedAt:nowIso()});
      await tbl().put(row);
      return row;
    },
    remove:(id:string):Promise<void>=>tbl().delete(id),
  };
}
async function validateTopicObjective(topicId:string, objectiveId:string|null) {
 const db=getDb(); const topic=await db.topics.get(topicId);
 if(!topic || topic.archivedAt) throw new ValidationError("Choose an active topic.");
 if(objectiveId) { const obj=await db.learningObjectives.get(objectiveId); if(!obj || obj.archivedAt || obj.topicId!==topicId) throw new ValidationError("Objective must belong to the selected topic."); }
}
export const revisionRepo = {
 ...createValidatedRepo("revisionTasks",RevisionTask,RevisionTaskInput),
 async create(input:RevisionTaskInput){await validateTopicObjective(input.topicId,input.objectiveId);return createValidatedRepo("revisionTasks",RevisionTask,RevisionTaskInput).create(input);},
 async update(id:string,input:RevisionTaskInput){await validateTopicObjective(input.topicId,input.objectiveId);return createValidatedRepo("revisionTasks",RevisionTask,RevisionTaskInput).update(id,input);},
 /** Commits a review event and its next schedule together, so history cannot drift from task state. */
 async recordReview(reviewInput:RevisionReviewInput,nextTaskInput:RevisionTaskInput):Promise<void>{
  const db=getDb();
  const now=nowIso();
  const reviewData=parseOrThrow(RevisionReviewInput,reviewInput);
  const nextData=parseOrThrow(RevisionTaskInput,nextTaskInput);
  if(
   reviewData.topicId!==nextData.topicId ||
   reviewData.outcome!==nextData.outcome ||
   reviewData.intervalDays!==nextData.intervalDays ||
   reviewData.reviewedAt!==nextData.lastReviewedAt ||
   nextData.status!=="due" ||
   new Date(nextData.dueAt).getTime()<=new Date(reviewData.reviewedAt).getTime()
  ){
   throw new ValidationError("Revision history and the next schedule must describe the same review.");
  }
  await validateTopicObjective(nextData.topicId,nextData.objectiveId);
  const review=parseOrThrow(RevisionReview,{...reviewData,id:newId(),createdAt:now,updatedAt:now});
  await db.transaction("rw",db.revisionTasks,db.revisionReviews,async()=>{
   const current=await db.revisionTasks.get(reviewData.revisionTaskId);
   if(!current || current.topicId!==reviewData.topicId){
    throw new ValidationError("This revision task no longer exists.");
   }
   if(current.status==="completed" || current.objectiveId!==nextData.objectiveId){
    throw new ValidationError("This revision task is no longer available for the selected review.");
   }
   if(current.lastReviewedAt && reviewData.reviewedAt<=current.lastReviewedAt){
    throw new ValidationError("A review must be newer than the task's previous review.");
   }
   const updated=parseOrThrow(RevisionTask,{...current,...nextData,updatedAt:now});
   await db.revisionTasks.put(updated);
   await db.revisionReviews.add(review);
  });
 },
};
export const mistakesRepo = {
 ...createValidatedRepo("mistakes",MistakeRecord,MistakeRecordInput),
 async create(input:MistakeRecordInput){await validateTopicObjective(input.topicId,input.objectiveId);return createValidatedRepo("mistakes",MistakeRecord,MistakeRecordInput).create(input);},
 async update(id:string,input:MistakeRecordInput){await validateTopicObjective(input.topicId,input.objectiveId);return createValidatedRepo("mistakes",MistakeRecord,MistakeRecordInput).update(id,input);},
};
export const studySessionsRepo = {
 ...createValidatedRepo("studySessions",StudySession,StudySessionInput),
 async create(input:StudySessionInput){await validateTopicObjective(input.topicId,null);return createValidatedRepo("studySessions",StudySession,StudySessionInput).create(input);},
 async update(id:string,input:StudySessionInput){await validateTopicObjective(input.topicId,null);return createValidatedRepo("studySessions",StudySession,StudySessionInput).update(id,input);},
};


 
/** Local planner preference stored in the same device-only metadata table. */
export const studyCapacityRepo = {
 async getDailyCapacity():Promise<number> {
  const row=await getDb().meta.get("dailyStudyCapacity");
  return typeof row?.value==="number"&&Number.isFinite(row.value)?Math.max(0,Math.min(720,row.value)):120;
 },
 async setDailyCapacity(minutes:number):Promise<void> {
  const value=Math.max(0,Math.min(720,Math.round(minutes)));
  await getDb().meta.put({key:"dailyStudyCapacity",value});
 },
};

 
/**
 * Review history is append-only and is written only by revisionRepo.recordReview,
 * in the same IndexedDB transaction as the updated schedule.
 */
export const revisionReviewsRepo = {
  list: (): Promise<RevisionReview[]> =>
    getDb().revisionReviews.orderBy("reviewedAt").reverse().toArray(),
};
