/**
 * Backup file format and restore planning. Pure functions: no IndexedDB access here.
 */
import { z } from "zod";
import {
  DEFAULT_SETTINGS,
  REFERENCES,
  RECORD_SCHEMAS,
  SCHEMA_VERSION,
  Settings,
  TABLE_LABELS,
  TABLE_NAMES,
  emptyDataSet,
  type DataSet,
  type TableName,
} from "./schemas";

export const BACKUP_FORMAT = "nexus-backup";
export const BACKUP_FORMAT_VERSION = 1;
export const MAX_BACKUP_BYTES = 25 * 1024 * 1024;

export interface BackupFile {
  format: typeof BACKUP_FORMAT;
  formatVersion: number;
  schemaVersion: number;
  exportedAt: string;
  app: { name: "Nexus" };
  settings: Settings;
  counts: Record<TableName, number>;
  data: DataSet;
}

export function buildBackup(data: DataSet, settings: Settings, now: Date = new Date()): BackupFile {
  const counts = Object.fromEntries(TABLE_NAMES.map((t) => [t, data[t].length])) as Record<
    TableName,
    number
  >;
  return {
    format: BACKUP_FORMAT,
    formatVersion: BACKUP_FORMAT_VERSION,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    app: { name: "Nexus" },
    settings,
    counts,
    data,
  };
}

const Envelope = z.object({
  format: z.literal(BACKUP_FORMAT),
  formatVersion: z.number().int().positive(),
  schemaVersion: z.number().int().positive(),
  exportedAt: z.iso.datetime({ offset: true }),
  settings: z.unknown().optional(),
  counts: z.record(z.string(), z.number().int().min(0)).optional(),
  data: z.record(z.string(), z.unknown()),
});

/**
 * Upgrades raw backup data from an older schema version, one step at a time.
 * `MIGRATIONS[n]` converts version n data to version n + 1. Empty while there is
 * only schema version 1.
 */
const MIGRATIONS: Record<number, (data: Record<string, unknown>) => Record<string, unknown>> = {
  1: (data) => ({ ...data, masteryEvidence: Array.isArray(data["masteryEvidence"]) ? data["masteryEvidence"] : [] }),
  2: (data) => ({ ...data, revisionTasks: [], mistakes: [], studySessions: [] }),
  3: (data) => ({ ...data, revisionReviews: [] }),
  4: (data) => ({ ...data, retrievalPrompts: [], retrievalAttempts: [], pastPapers: [], paperQuestions: [] }),
  5: (data) => ({ ...data, examResults: [], focusSessions: [] }),
};

export interface InvalidRecord {
  table: TableName;
  index: number;
  id: string | null;
  reason: string;
}

export interface ParsedBackup {
  exportedAt: string;
  schemaVersion: number;
  settings: Settings | null;
  data: DataSet;
  invalid: InvalidRecord[];
  /** Keys in the file's `data` that this version does not know. They are ignored. */
  unknownTables: string[];
}

export type ParseResult = { ok: true; backup: ParsedBackup } | { ok: false; error: string };

function describeIssue(error: z.ZodError): string {
  const issue = error.issues[0];
  if (!issue) return "Invalid record";
  const path = issue.path.join(".");
  return path ? `${path}: ${issue.message}` : issue.message;
}

export function parseBackup(text: string): ParseResult {
  if (new TextEncoder().encode(text).byteLength > MAX_BACKUP_BYTES) {
    return { ok: false, error: "The backup exceeds the 25 MB size limit." };
  }
  if (text.trim().length === 0) return { ok: false, error: "The file is empty." };
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: "The file is not valid JSON. It may be damaged or incomplete." };
  }
  const envelope = Envelope.safeParse(raw);
  if (!envelope.success) {
    return { ok: false, error: "This is not a Nexus backup file." };
  }
  const env = envelope.data;
  if (env.counts) {
    for (const [table, count] of Object.entries(env.counts)) {
      const rows = env.data[table];
      const actualCount = Array.isArray(rows) ? rows.length : 0;
      if (actualCount !== count) {
        return { ok: false, error: `The backup record count for "${table}" does not match its contents.` };
      }
    }
    for (const [table, rows] of Object.entries(env.data)) {
      if (Array.isArray(rows) && env.counts[table] === undefined) {
        return { ok: false, error: `The backup is missing a record count for "${table}".` };
      }
    }
  }
  if (env.formatVersion > BACKUP_FORMAT_VERSION || env.schemaVersion > SCHEMA_VERSION) {
    return {
      ok: false,
      error: `This backup was made by a newer version of Nexus (schema ${env.schemaVersion}). Update the app, then try again.`,
    };
  }

  let rawData = env.data;
  for (let v = env.schemaVersion; v < SCHEMA_VERSION; v++) {
    const migrate = MIGRATIONS[v];
    if (!migrate) return { ok: false, error: `No upgrade path from backup schema ${v}.` };
    rawData = migrate(rawData);
  }

  const data = emptyDataSet();
  const invalid: InvalidRecord[] = [];
  for (const table of TABLE_NAMES) {
    const rows = rawData[table];
    if (rows === undefined) continue;
    if (!Array.isArray(rows)) {
      return { ok: false, error: `"${TABLE_LABELS[table]}" in this backup is not a list.` };
    }
    const seen = new Set<string>();
    const target = data[table] as unknown[];
    rows.forEach((row: unknown, index) => {
      const parsed = RECORD_SCHEMAS[table].safeParse(row);
      const rawId =
        typeof row === "object" && row !== null && "id" in row && typeof row.id === "string"
          ? row.id
          : null;
      if (!parsed.success) {
        invalid.push({ table, index, id: rawId, reason: describeIssue(parsed.error) });
      } else if (seen.has(parsed.data.id)) {
        invalid.push({ table, index, id: rawId, reason: "Duplicate id inside the backup" });
      } else {
        seen.add(parsed.data.id);
        target.push(parsed.data);
      }
    });
  }

  // Cross-parent validation complements the generic foreign-key checks used by restore planning.
  // Invalid child records are excluded from the parsed dataset so they cannot be restored accidentally.
  const rejectRelationship = (table: TableName, id: string, reason: string) => {
    const rows = data[table] as { id: string }[];
    const index = rows.findIndex((row) => row.id === id);
    if (index < 0) return;
    invalid.push({ table, index, id, reason });
    rows.splice(index, 1);
  };
  for (const prompt of [...data.retrievalPrompts]) {
    const topic = data.topics.find((row) => row.id === prompt.topicId);
    const objective = prompt.objectiveId ? data.learningObjectives.find((row) => row.id === prompt.objectiveId) : null;
    if (!topic || (objective && (objective.topicId !== topic.id || objective.subjectId !== topic.subjectId))) {
      rejectRelationship("retrievalPrompts", prompt.id, "Prompt topic and objective must belong to the same syllabus location");
    }
  }
  for (const attempt of [...data.retrievalAttempts]) {
    const prompt = data.retrievalPrompts.find((row) => row.id === attempt.promptId);
    if (!prompt || prompt.topicId !== attempt.topicId || prompt.objectiveId !== attempt.objectiveId) {
      rejectRelationship("retrievalAttempts", attempt.id, "Attempt must match its source retrieval prompt");
    }
  }
  for (const question of [...data.paperQuestions]) {
    const paper = data.pastPapers.find((row) => row.id === question.paperId);
    const topics = question.topicIds.map((id) => data.topics.find((row) => row.id === id));
    const objectives = question.objectiveIds.map((id) => data.learningObjectives.find((row) => row.id === id));
    if (!paper || topics.some((topic) => !topic || topic.subjectId !== paper.subjectId) ||
      objectives.some((objective) => !objective || !question.topicIds.includes(objective.topicId) || objective.subjectId !== paper.subjectId)) {
      rejectRelationship("paperQuestions", question.id, "Question syllabus links must belong to the past paper's subject and selected topics");
    }
  }
  for (const result of [...data.examResults]) {
    const exam = data.examinations.find((row) => row.id === result.examinationId);
    const component = result.componentId ? data.assessmentComponents.find((row) => row.id === result.componentId) : null;
    const topics = result.topicIds.map((id) => data.topics.find((row) => row.id === id));
    const objectives = result.objectiveIds.map((id) => data.learningObjectives.find((row) => row.id === id));
    if (!exam || !exam.subjectIds.includes(result.subjectId) ||
      (result.componentId && (!component || component.examinationId !== result.examinationId ||
        (component.subjectId !== null && component.subjectId !== result.subjectId))) ||
      topics.some((topic) => !topic || topic.subjectId !== result.subjectId) ||
      objectives.some((objective) => !objective || !result.topicIds.includes(objective.topicId) || objective.subjectId !== result.subjectId)) {
      rejectRelationship("examResults", result.id, "Result exam, subject, component and syllabus links must belong to the same academic context");
    }
    if (component && result.maxMarks !== null && component.maxMarks !== result.maxMarks) {
      rejectRelationship("examResults", result.id, "Recorded full marks must match the configured assessment component");
    }
  }
  const settings = Settings.safeParse(env.settings);
  const known = new Set<string>(TABLE_NAMES);
  return {
    ok: true,
    backup: {
      exportedAt: env.exportedAt,
      schemaVersion: env.schemaVersion,
      settings: settings.success ? settings.data : null,
      data,
      invalid,
      unknownTables: Object.keys(rawData).filter((k) => !known.has(k)),
    },
  };
}

// ---------- Restore planning ----------

export type ConflictStrategy = "newer" | "local" | "backup";
export type RestoreMode = "merge" | "replace";

export interface TablePlan {
  inFile: number;
  added: number;
  unchanged: number;
  conflicts: number;
  /** Conflicts that will be overwritten with the backup's version. */
  overwritten: number;
  invalid: number;
}

export interface RestorePlan {
  mode: RestoreMode;
  tables: Record<TableName, TablePlan>;
  /** Records to write (merge) or the full new contents (replace). */
  toWrite: DataSet;
  totals: { added: number; unchanged: number; conflicts: number; overwritten: number; invalid: number };
  /** Records that would point at something that will not exist after the restore. */
  danglingReferences: string[];
}

function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) =>
      a < b ? -1 : a > b ? 1 : 0,
    );
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`).join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

type AnyRecord = { id: string; updatedAt: string };

export function planRestore(
  local: DataSet,
  backup: ParsedBackup,
  mode: RestoreMode,
  strategy: ConflictStrategy,
): RestorePlan {
  const tables = {} as Record<TableName, TablePlan>;
  const toWrite = emptyDataSet();
  const result = emptyDataSet(); // what each table will contain afterwards
  const totals = { added: 0, unchanged: 0, conflicts: 0, overwritten: 0, invalid: 0 };

  for (const table of TABLE_NAMES) {
    const incoming = backup.data[table] as AnyRecord[];
    const existing = local[table] as AnyRecord[];
    const byId = new Map(existing.map((r) => [r.id, r]));
    const plan: TablePlan = {
      inFile: incoming.length,
      added: 0,
      unchanged: 0,
      conflicts: 0,
      overwritten: 0,
      invalid: backup.invalid.filter((i) => i.table === table).length,
    };
    const write = toWrite[table] as AnyRecord[];
    const after = result[table] as AnyRecord[];

    if (mode === "replace") {
      plan.added = incoming.length;
      write.push(...incoming);
      after.push(...incoming);
    } else {
      const merged = new Map(byId);
      for (const record of incoming) {
        const current = byId.get(record.id);
        if (!current) {
          plan.added++;
          write.push(record);
          merged.set(record.id, record);
        } else if (stableStringify(current) === stableStringify(record)) {
          plan.unchanged++;
        } else {
          plan.conflicts++;
          const useBackup =
            strategy === "backup" ||
            (strategy === "newer" && record.updatedAt > current.updatedAt);
          if (useBackup) {
            plan.overwritten++;
            write.push(record);
            merged.set(record.id, record);
          }
        }
      }
      after.push(...merged.values());
    }
    tables[table] = plan;
    totals.added += plan.added;
    totals.unchanged += plan.unchanged;
    totals.conflicts += plan.conflicts;
    totals.overwritten += plan.overwritten;
    totals.invalid += plan.invalid;
  }

  return {
    mode,
    tables,
    toWrite,
    totals,
    danglingReferences: [
      ...findDanglingReferences(result, toWrite),
      ...findRelationshipIssues(result),
    ],
  };
}

/**
 * Checks relationships that cannot be expressed as simple foreign keys. This
 * runs against the complete post-restore dataset so updating a parent cannot
 * silently leave an existing child linked to the wrong academic record.
 */
export function findRelationshipIssues(data: DataSet): string[] {
  const subjects = new Map(data.subjects.map((record) => [record.id, record]));
  const chapters = new Map(data.chapters.map((record) => [record.id, record]));
  const topics = new Map(data.topics.map((record) => [record.id, record]));
  const objectives = new Map(data.learningObjectives.map((record) => [record.id, record]));
  const exams = new Map(data.examinations.map((record) => [record.id, record]));
  const revisions = new Map(data.revisionTasks.map((record) => [record.id, record]));
  const issues: string[] = [];

  for (const topic of data.topics) {
    const chapter = chapters.get(topic.chapterId);
    if (chapter && chapter.subjectId !== topic.subjectId) issues.push("A topic is linked to a chapter from a different subject.");
  }
  for (const objective of data.learningObjectives) {
    const topic = topics.get(objective.topicId);
    if (topic && topic.subjectId !== objective.subjectId) issues.push("A learning objective is linked to a different subject than its topic.");
  }
  for (const resource of data.resources) {
    const chapter = resource.chapterId ? chapters.get(resource.chapterId) : null;
    const topic = resource.topicId ? topics.get(resource.topicId) : null;
    if (chapter && resource.subjectId !== chapter.subjectId) issues.push("A resource's chapter does not belong to its selected subject.");
    if (topic && (resource.subjectId !== topic.subjectId || (resource.chapterId && resource.chapterId !== topic.chapterId))) issues.push("A resource's topic does not match its selected subject and chapter.");
  }
  for (const exam of data.examinations) {
    if (exam.academicYearId && exam.subjectIds.some((id) => subjects.get(id)?.academicYearId !== exam.academicYearId)) {
      issues.push("An examination contains a subject outside its selected academic year.");
    }
  }
  for (const component of data.assessmentComponents) {
    if (component.subjectId && !exams.get(component.examinationId)?.subjectIds.includes(component.subjectId)) {
      issues.push("An assessment component is linked to a subject outside its examination.");
    }
  }
  for (const evidence of data.masteryEvidence) {
    if (evidence.objectiveId && objectives.get(evidence.objectiveId)?.topicId !== evidence.topicId) {
      issues.push("Mastery evidence is linked to an objective from a different topic.");
    }
  }
  for (const task of data.revisionTasks) {
    if (task.objectiveId && objectives.get(task.objectiveId)?.topicId !== task.topicId) {
      issues.push("A revision task is linked to an objective from a different topic.");
    }
  }
  for (const review of data.revisionReviews) {
    if (revisions.get(review.revisionTaskId)?.topicId !== review.topicId) {
      issues.push("Revision history does not match its revision task.");
    }
  }
  for (const mistake of data.mistakes) {
    if (mistake.objectiveId && objectives.get(mistake.objectiveId)?.topicId !== mistake.topicId) {
      issues.push("A mistake is linked to an objective from a different topic.");
    }
  }
  const prompts = new Map(data.retrievalPrompts.map((record) => [record.id, record]));
  const papers = new Map(data.pastPapers.map((record) => [record.id, record]));
  for (const prompt of data.retrievalPrompts) {
    if (prompt.objectiveId && objectives.get(prompt.objectiveId)?.topicId !== prompt.topicId) {
      issues.push("A retrieval prompt is linked to an objective from a different topic.");
    }
  }
  for (const attempt of data.retrievalAttempts) {
    const prompt = prompts.get(attempt.promptId);
    if (!prompt || prompt.topicId !== attempt.topicId || prompt.objectiveId !== attempt.objectiveId) {
      issues.push("A retrieval attempt does not match its source prompt.");
    }
  }
  for (const question of data.paperQuestions) {
    const paper = papers.get(question.paperId);
    if (!paper) continue;
    if (question.topicIds.some((id) => topics.get(id)?.subjectId !== paper.subjectId)) {
      issues.push("A past-paper question is mapped to a topic outside its paper subject.");
    }
    if (question.objectiveIds.some((id) => {
      const objective = objectives.get(id);
      return !objective || !question.topicIds.includes(objective.topicId) || objective.subjectId !== paper.subjectId;
    })) {
      issues.push("A past-paper question has an objective that does not match its mapped topics and subject.");
    }
  }
  return [...new Set(issues)];
}

/** Lists references from `subset` records to ids missing from `all`. */
export function findDanglingReferences(all: DataSet, subset: DataSet = all): string[] {
  const ids = Object.fromEntries(
    TABLE_NAMES.map((t) => [t, new Set((all[t] as AnyRecord[]).map((r) => r.id))]),
  ) as Record<TableName, Set<string>>;
  const counts = new Map<string, number>();
  for (const table of TABLE_NAMES) {
    for (const record of subset[table] as unknown as Record<string, unknown>[]) {
      for (const ref of REFERENCES[table]) {
        const value = record[ref.field];
        const values = ref.many && Array.isArray(value) ? value : [value];
        for (const v of values) {
          if (typeof v === "string" && !ids[ref.table].has(v)) {
            const key = `${TABLE_LABELS[table]} → missing ${TABLE_LABELS[ref.table].toLowerCase()}`;
            counts.set(key, (counts.get(key) ?? 0) + 1);
          }
        }
      }
    }
  }
  return [...counts.entries()].map(([key, n]) => `${key} (${n})`);
}

export function backupFileName(now: Date = new Date()): string {
  const stamp = now.toISOString().slice(0, 19).replace(/[:T]/g, "-");
  return `nexus-backup-${stamp}.json`;
}

export { DEFAULT_SETTINGS };