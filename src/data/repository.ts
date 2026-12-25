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
  RetrievalPrompt, RetrievalPromptInput, RetrievalAttempt, RetrievalAttemptInput,
  PastPaper, PastPaperInput, PaperQuestion, PaperQuestionInput, ExamResult, ExamResultInput, FocusSession, FocusSessionInput,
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
import { nextRetrievalInterval } from "@/domain/retrieval";
import { groupOutline, type OutlineItem } from "@/domain/syllabus-parse";
import { getDb } from "./db";
import { loadSettings, saveSettings } from "./settings";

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

function ensureActive<T extends { archivedAt: string | null }>(record: T | undefined, label: string): asserts record is T {
  if (!record || record.archivedAt !== null) throw new ValidationError(`Choose an active ${label}.`);
}

async function validateYearLevel(levelId: string | null): Promise<void> {
  if (levelId) ensureActive(await getDb().academicLevels.get(levelId), "academic level");
}
async function validateSubjectYear(academicYearId: string): Promise<void> {
  ensureActive(await getDb().academicYears.get(academicYearId), "academic year");
}
async function validateChapterSubject(subjectId: string): Promise<void> {
  ensureActive(await getDb().subjects.get(subjectId), "subject");
}
async function validateTopicParents(subjectId: string, chapterId: string): Promise<void> {
  const db = getDb();
  const [subject, chapter] = await Promise.all([db.subjects.get(subjectId), db.chapters.get(chapterId)]);
  ensureActive(subject, "subject");
  ensureActive(chapter, "chapter");
  if (chapter.subjectId !== subjectId) throw new ValidationError("The selected chapter belongs to a different subject.", { chapterId: "Choose a chapter from this subject." });
}
async function validateObjectiveParents(subjectId: string, topicId: string): Promise<void> {
  const db = getDb();
  const [subject, topic] = await Promise.all([db.subjects.get(subjectId), db.topics.get(topicId)]);
  ensureActive(subject, "subject");
  ensureActive(topic, "topic");
  if (topic.subjectId !== subjectId) throw new ValidationError("The selected topic belongs to a different subject.", { topicId: "Choose a topic from this subject." });
}
async function validateResourceParents(input: ResourceInput): Promise<void> {
  const db = getDb();
  if (input.subjectId) ensureActive(await db.subjects.get(input.subjectId), "subject");
  if (input.chapterId) {
    const chapter = await db.chapters.get(input.chapterId);
    ensureActive(chapter, "chapter");
    if (!input.subjectId || chapter.subjectId !== input.subjectId) throw new ValidationError("The selected chapter does not belong to the selected subject.", { chapterId: "Choose a matching chapter." });
  }
  if (input.topicId) {
    const topic = await db.topics.get(input.topicId);
    ensureActive(topic, "topic");
    if (!input.subjectId || topic.subjectId !== input.subjectId || (input.chapterId && topic.chapterId !== input.chapterId)) {
      throw new ValidationError("The selected topic does not match the selected subject and chapter.", { topicId: "Choose a matching topic." });
    }
  }
}

const yearsBase = createRepository("academicYears", AcademicYear, AcademicYearInput, true);
export const yearsRepo = {
  ...yearsBase,
  async create(input: AcademicYearInput) { await validateYearLevel(input.levelId); return yearsBase.create(input); },
  async update(id: string, input: AcademicYearInput) { await validateYearLevel(input.levelId); return yearsBase.update(id, input); },
};
const subjectsBase = createRepository("subjects", Subject, SubjectInput, true);
export const subjectsRepo = {
  ...subjectsBase,
  async create(input: SubjectInput) { await validateSubjectYear(input.academicYearId); return subjectsBase.create(input); },
  async update(id: string, input: SubjectInput) { await validateSubjectYear(input.academicYearId); return subjectsBase.update(id, input); },
};
const chaptersBase = createRepository("chapters", Chapter, ChapterInput, true);
export const chaptersRepo = {
  ...chaptersBase,
  async create(input: ChapterInput) { await validateChapterSubject(input.subjectId); return chaptersBase.create(input); },
  async update(id: string, input: ChapterInput) { await validateChapterSubject(input.subjectId); return chaptersBase.update(id, input); },
};
const topicsBase = createRepository("topics", Topic, TopicInput, true);
export const topicsRepo = {
  ...topicsBase,
  async create(input: TopicInput) { await validateTopicParents(input.subjectId, input.chapterId); return topicsBase.create(input); },
  async update(id: string, input: TopicInput) { await validateTopicParents(input.subjectId, input.chapterId); return topicsBase.update(id, input); },
};
const objectivesBase = createRepository("learningObjectives", LearningObjective, LearningObjectiveInput, true);
export const objectivesRepo = {
  ...objectivesBase,
  async create(input: LearningObjectiveInput) { await validateObjectiveParents(input.subjectId, input.topicId); return objectivesBase.create(input); },
  async update(id: string, input: LearningObjectiveInput) { await validateObjectiveParents(input.subjectId, input.topicId); return objectivesBase.update(id, input); },
};
const resourcesBase = createRepository("resources", Resource, ResourceInput, true);
export const resourcesRepo = {
  ...resourcesBase,
  async create(input: ResourceInput) { await validateResourceParents(input); return resourcesBase.create(input); },
  async update(id: string, input: ResourceInput) { await validateResourceParents(input); return resourcesBase.update(id, input); },
};
const examsBase = createRepository("examinations", Examination, ExaminationInput, false);
async function validateExamParents(input: ExaminationInput): Promise<void> {
  const db = getDb();
  if (input.academicYearId) ensureActive(await db.academicYears.get(input.academicYearId), "academic year");
  const subjects = await Promise.all(input.subjectIds.map((id) => db.subjects.get(id)));
  subjects.forEach((subject) => ensureActive(subject, "subject"));
  if (input.academicYearId && subjects.some((subject) => subject?.academicYearId !== input.academicYearId)) {
    throw new ValidationError("Every linked subject must belong to the selected academic year.", { subjectIds: "Choose subjects from the selected academic year." });
  }
}
const validatedExamsBase = {
  ...examsBase,
  async create(input: ExaminationInput) { await validateExamParents(input); return examsBase.create(input); },
  async update(id: string, input: ExaminationInput) { await validateExamParents(input); return examsBase.update(id, input); },
};
const componentsBase = createRepository("assessmentComponents", AssessmentComponent, AssessmentComponentInput, false);
const validatedComponentsBase = {
  ...componentsBase,
  async create(input: AssessmentComponentInput) {
    const exam = await getDb().examinations.get(input.examinationId);
    if (!exam) throw new ValidationError("Choose an existing examination.");
    if (input.subjectId && !exam.subjectIds.includes(input.subjectId)) throw new ValidationError("The component subject must be linked to this examination.", { subjectId: "Choose a subject in this examination." });
    return componentsBase.create(input);
  },
  async update(id: string, input: AssessmentComponentInput) {
    const exam = await getDb().examinations.get(input.examinationId);
    if (!exam) throw new ValidationError("Choose an existing examination.");
    if (input.subjectId && !exam.subjectIds.includes(input.subjectId)) throw new ValidationError("The component subject must be linked to this examination.", { subjectId: "Choose a subject in this examination." });
    return componentsBase.update(id, input);
  },
};
const linksBase = createRepository("prerequisiteLinks", PrerequisiteLink, PrerequisiteLinkInput, false);

export const examsRepo = {
  ...validatedExamsBase,
  /** Deletes the exam and the assessment components that belong only to it. */
  async remove(id: string): Promise<void> {
    const db = getDb();
    await db.transaction("rw", db.examinations, db.assessmentComponents, db.examResults, async () => {
      await db.examResults.where("examinationId").equals(id).delete();
      await db.assessmentComponents.where("examinationId").equals(id).delete();
      await db.examinations.delete(id);
    });
  },
};

export const componentsRepo = {
  ...validatedComponentsBase,
  async remove(id: string): Promise<void> {
    if (await getDb().examResults.where("componentId").equals(id).count()) {
      throw new ValidationError("This component has recorded results. Preserve the component and its history.");
    }
    await getDb().assessmentComponents.delete(id);
  },
};

export const prerequisitesRepo = {
  list: linksBase.list,
  async create(input: PrerequisiteLinkInput): Promise<PrerequisiteLink> {
    const db = getDb();
    ensureActive(await db.topics.get(input.topicId), "topic");
    ensureActive(await db.topics.get(input.requiresTopicId), "prerequisite topic");
    const problem = prerequisiteProblem(await linksBase.list(), input.topicId, input.requiresTopicId);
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
  ensureActive(await db.subjects.get(subjectId), "subject");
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
 
function createValidatedRepo<K extends "revisionTasks" | "revisionReviews" | "mistakes" | "studySessions" | "retrievalPrompts" | "retrievalAttempts" | "pastPapers" | "paperQuestions" | "examResults" | "focusSessions", I extends object>(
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
 async remove(id:string):Promise<void>{
  const db=getDb();
  await db.transaction("rw",db.revisionTasks,db.revisionReviews,async()=>{
   const historyCount=await db.revisionReviews.where("revisionTaskId").equals(id).count();
   if(historyCount>0) throw new ValidationError("This revision has review history and cannot be deleted. Keep the learning record intact.");
   await db.revisionTasks.delete(id);
  });
 },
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
 async createMany(inputs:StudySessionInput[]):Promise<StudySession[]> {
  const db=getDb();
  for(const input of inputs) await validateTopicObjective(input.topicId,null);
  const now=nowIso();
  const rows=inputs.map(input=>parseOrThrow(StudySession,{...parseOrThrow(StudySessionInput,input),id:newId(),createdAt:now,updatedAt:now}));
  await db.transaction("rw",db.studySessions,async()=>{await db.studySessions.bulkAdd(rows);});
  return rows;
 },
 async update(id:string,input:StudySessionInput){await validateTopicObjective(input.topicId,null);return createValidatedRepo("studySessions",StudySession,StudySessionInput).update(id,input);},
};


 

async function validatePaperQuestion(input: PaperQuestionInput): Promise<void> {
  const db = getDb();
  const paper = await db.pastPapers.get(input.paperId);
  if (!paper || paper.archivedAt) throw new ValidationError("Choose an active past paper.");
  const topics = await Promise.all(input.topicIds.map((id) => db.topics.get(id)));
  if (topics.some((topic) => !topic || topic.archivedAt || topic.subjectId !== paper.subjectId)) {
    throw new ValidationError("Every mapped topic must be active and belong to the paper's subject.", { topicIds: "Check the selected topics." });
  }
  const objectives = await Promise.all(input.objectiveIds.map((id) => db.learningObjectives.get(id)));
  if (objectives.some((objective) => !objective || objective.archivedAt || !input.topicIds.includes(objective.topicId) || objective.subjectId !== paper.subjectId)) {
    throw new ValidationError("Every mapped objective must belong to one of the selected topics.", { objectiveIds: "Check the selected objectives." });
  }
}

export const retrievalPromptsRepo = {
  list: (): Promise<RetrievalPrompt[]> => getDb().retrievalPrompts.orderBy("dueAt").toArray(),
  async create(input: RetrievalPromptInput): Promise<RetrievalPrompt> {
    await validateTopicObjective(input.topicId, input.objectiveId);
    return createValidatedRepo("retrievalPrompts", RetrievalPrompt, RetrievalPromptInput).create(input);
  },
  async update(id: string, input: RetrievalPromptInput): Promise<RetrievalPrompt> {
    await validateTopicObjective(input.topicId, input.objectiveId);
    const hasAttempts = await getDb().retrievalAttempts.where("promptId").equals(id).count();
    if (hasAttempts) {
      const existing = await getDb().retrievalPrompts.get(id);
      if (!existing || existing.topicId !== input.topicId || existing.objectiveId !== input.objectiveId) {
        throw new ValidationError("A prompt with attempt history cannot be moved to a different syllabus location.");
      }
    }
    return createValidatedRepo("retrievalPrompts", RetrievalPrompt, RetrievalPromptInput).update(id, input);
  },
  async recordAttempt(input: RetrievalAttemptInput): Promise<RetrievalAttempt> {
    const db = getDb();
    await validateTopicObjective(input.topicId, input.objectiveId);
    const now = nowIso();
    let saved!: RetrievalAttempt;
    await db.transaction("rw", db.retrievalPrompts, db.retrievalAttempts, async () => {
      const current = await db.retrievalPrompts.get(input.promptId);
      if (!current || current.status !== "active") throw new ValidationError("This retrieval prompt is no longer active.");
      if (input.topicId !== current.topicId || input.objectiveId !== current.objectiveId) {
        throw new ValidationError("The attempt must match its source prompt.");
      }
      if (current.lastAttemptAt && input.attemptedAt <= current.lastAttemptAt) {
        throw new ValidationError("An attempt must be newer than the prompt's latest recorded attempt.");
      }
      const intervalDays = nextRetrievalInterval(input.outcome, current.intervalDays);
      saved = parseOrThrow(RetrievalAttempt, {
        ...parseOrThrow(RetrievalAttemptInput, input),
        intervalDays, id: newId(), createdAt: now, updatedAt: now,
      });
      const updated = parseOrThrow(RetrievalPrompt, {
        ...current, intervalDays,
        dueAt: new Date(new Date(input.attemptedAt).getTime() + intervalDays * 86400000).toISOString(),
        lastAttemptAt: input.attemptedAt, lastOutcome: input.outcome, updatedAt: now,
      });
      await db.retrievalAttempts.add(saved);
      await db.retrievalPrompts.put(updated);
    });
    return saved;

  },
  async attempts(promptId: string): Promise<RetrievalAttempt[]> {
    const rows = await getDb().retrievalAttempts.where("promptId").equals(promptId).toArray();
    return rows.sort((a, b) => b.attemptedAt.localeCompare(a.attemptedAt));
  },
};

export const pastPapersRepo = {
  list: (): Promise<PastPaper[]> => getDb().pastPapers.toArray(),
  async create(input: PastPaperInput) {
    const subject = await getDb().subjects.get(input.subjectId);
    if (!subject || subject.archivedAt) throw new ValidationError("Choose an active subject.");
    return createValidatedRepo("pastPapers", PastPaper, PastPaperInput).create(input);
  },
  async update(id: string, input: PastPaperInput) {
    const db = getDb();
    const subject = await db.subjects.get(input.subjectId);
    if (!subject || subject.archivedAt) throw new ValidationError("Choose an active subject.");
    const current = await db.pastPapers.get(id);
    if (!current) throw new ValidationError("This past paper no longer exists.");
    if (current.subjectId !== input.subjectId && await db.paperQuestions.where("paperId").equals(id).count() > 0) {
      throw new ValidationError("A paper with mapped questions cannot be moved to another subject.");
    }
    return createValidatedRepo("pastPapers", PastPaper, PastPaperInput).update(id, input);
  },
};

export const paperQuestionsRepo = {
  list: (paperId: string): Promise<PaperQuestion[]> =>
    getDb().paperQuestions.where("paperId").equals(paperId).toArray(),
  async create(input: PaperQuestionInput) {
    await validatePaperQuestion(input);
    return createValidatedRepo("paperQuestions", PaperQuestion, PaperQuestionInput).create(input);
  },
  async update(id: string, input: PaperQuestionInput) {
    await validatePaperQuestion(input);
    return createValidatedRepo("paperQuestions", PaperQuestion, PaperQuestionInput).update(id, input);
  },
  remove: (id: string): Promise<void> => getDb().paperQuestions.delete(id),
};

async function validateExamResult(input: ExamResultInput, excludeId?: string): Promise<void> {
  const db = getDb();
  const exam = await db.examinations.get(input.examinationId);
  if (!exam) throw new ValidationError("Choose an existing examination.");
  if (!exam.subjectIds.includes(input.subjectId)) {
    throw new ValidationError("The selected subject is not part of this examination.");
  }
  if (input.componentId) {
    const component = await db.assessmentComponents.get(input.componentId);
    if (!component || component.examinationId !== exam.id ||
      (component.subjectId !== null && component.subjectId !== input.subjectId)) {
      throw new ValidationError("Choose an assessment component belonging to this examination and subject.");
    }
    if (input.maxMarks !== null && input.maxMarks !== component.maxMarks) {
      throw new ValidationError("Full marks must match the configured assessment component.");
    }
  }
  const topics = await Promise.all(input.topicIds.map((id) => db.topics.get(id)));
  if (topics.some((topic) => !topic || topic.archivedAt || topic.subjectId !== input.subjectId)) {
    throw new ValidationError("Every mapped topic must be active and belong to the selected subject.");
  }
  const objectives = await Promise.all(input.objectiveIds.map((id) => db.learningObjectives.get(id)));
  if (objectives.some((objective) => !objective || objective.archivedAt ||
    !input.topicIds.includes(objective.topicId) || objective.subjectId !== input.subjectId)) {
    throw new ValidationError("Every mapped objective must belong to one of the selected topics.");
  }
  const existing = (await db.examResults.where("examinationId").equals(input.examinationId).toArray())
    .filter((row) => row.subjectId === input.subjectId);
  const others = existing.filter((row) => row.id !== excludeId);
  if (others.some((row) => row.componentId === input.componentId)) {
    throw new ValidationError("A result for this examination, subject and component already exists.");
  }
  if (others.length && (input.componentId === null || others.some((row) => row.componentId === null))) {
    throw new ValidationError("Use either one overall subject result or component-level results, not both.");
  }
}

export const examResultsRepo = {
  list: (): Promise<ExamResult[]> => getDb().examResults.orderBy("satAt").reverse().toArray(),
  async create(input: ExamResultInput): Promise<ExamResult> {
    const db = getDb();
    let row!: ExamResult;
    await db.transaction("rw", db.examResults, db.examinations, db.assessmentComponents, db.topics, db.learningObjectives, async () => {
      await validateExamResult(input);
      row = await createValidatedRepo("examResults", ExamResult, ExamResultInput).create(input);
    });
    return row;
  },
  async update(id: string, input: ExamResultInput): Promise<ExamResult> {
    const db = getDb();
    let row!: ExamResult;
    await db.transaction("rw", db.examResults, db.examinations, db.assessmentComponents, db.topics, db.learningObjectives, async () => {
      await validateExamResult(input, id);
      row = await createValidatedRepo("examResults", ExamResult, ExamResultInput).update(id, input);
    });
    return row;
  },
  remove: (id: string): Promise<void> => getDb().examResults.delete(id),
};

export const focusSessionsRepo = {
  list: (): Promise<FocusSession[]> => getDb().focusSessions.orderBy("startedAt").reverse().toArray(),
  async start(input: Pick<FocusSessionInput, "topicId" | "plannedMinutes" | "startedAt" | "notes">): Promise<FocusSession> {
    const db = getDb();
    if (input.topicId) await validateTopicObjective(input.topicId, null);
    const now = nowIso();
    const row = parseOrThrow(FocusSession, {
      ...input, endedAt: null, actualMinutes: null, interruptionCount: 0,
      status: "active", id: newId(), createdAt: now, updatedAt: now,
    });
    await db.transaction("rw", db.focusSessions, async () => {
      const active = await db.focusSessions.where("status").equals("active").count();
      if (active > 0) throw new ValidationError("Finish the active focus session before starting another.");
      await db.focusSessions.add(row);
    });
    return row;
  },
  async logManual(input: {
    topicId: string | null; plannedMinutes: number; startedAt: string; endedAt: string;
    actualMinutes: number; interruptionCount: number; notes: string;
  }): Promise<FocusSession> {
    if (new Date(input.endedAt).getTime() <= new Date(input.startedAt).getTime()) {
      throw new ValidationError("The manual session end time must be after its start time.");
    }
    if (input.topicId) await validateTopicObjective(input.topicId, null);
    return createValidatedRepo("focusSessions", FocusSession, FocusSessionInput).create({
      ...input, status: "completed",
    });
  },
  async finish(id: string, endedAt: string, interruptionCount: number, notes: string, status: "completed" | "abandoned" = "completed"): Promise<FocusSession> {
    const db = getDb();
    const current = await db.focusSessions.get(id);
    if (!current || current.status !== "active") throw new ValidationError("This focus session is no longer active.");
    if (new Date(endedAt).getTime() <= new Date(current.startedAt).getTime()) {
      throw new ValidationError("A focus session must have a positive duration.");
    }
    const actualMinutes = Math.max(0, Math.round((new Date(endedAt).getTime() - new Date(current.startedAt).getTime()) / 60000));
    const row = parseOrThrow(FocusSession, {
      ...current, endedAt, actualMinutes, interruptionCount, notes, status, updatedAt: nowIso(),
    });
    await db.transaction("rw", db.focusSessions, async () => {
      const latest = await db.focusSessions.get(id);
      if (!latest || latest.status !== "active") throw new ValidationError("This focus session has already been finished.");
      await db.focusSessions.put(row);
    });
    return row;
  },
};

/** Local planner preference stored in the same device-only metadata table. */
export const studyCapacityRepo = {
 async getDailyCapacity():Promise<number> {
  return (await loadSettings()).dailyStudyCapacityMinutes;
 },
 async setDailyCapacity(minutes:number):Promise<void> {
  const settings=await loadSettings();
  const value=Math.max(0,Math.min(720,Math.round(minutes)));
  await saveSettings({...settings,dailyStudyCapacityMinutes:value});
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
