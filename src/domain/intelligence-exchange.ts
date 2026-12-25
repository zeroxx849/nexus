/**
 * Nexus Intelligence Exchange.
 *
 * This module only packages local records and validates external proposals.
 * It never performs network requests or writes to IndexedDB.
 */
import { z } from "zod";
import { SCHEMA_VERSION, type DataSet } from "./schemas";

export const CONTEXT_CATEGORIES = [
  "resources",
  "mastery",
  "revision",
  "mistakes",
  "study",
  "retrieval",
  "exams",
  "pastPapers",
] as const;
export type ContextCategory = (typeof CONTEXT_CATEGORIES)[number];

export const CONTEXT_CATEGORY_LABELS: Record<ContextCategory, string> = {
  resources: "Learning resources",
  mastery: "Mastery evidence",
  revision: "Revision history",
  mistakes: "Mistake journal",
  study: "Study and focus sessions",
  retrieval: "Retrieval practice",
  exams: "Examinations and results",
  pastPapers: "Past papers and questions",
};

export interface ContextPackageOptions {
  subjectIds: string[];
  categories: ContextCategory[];
  includeFreeText?: boolean;
  packageId?: string;
  now?: Date;
}

export interface ContextPackage {
  format: "nexus-context";
  formatVersion: 1;
  packageId: string;
  exportedAt: string;
  nexusSchemaVersion: number;
  scope: {
    subjectIds: string[];
    categories: ContextCategory[];
    includesFreeText: boolean;
  };
  counts: Record<string, number>;
  data: Record<string, unknown[]>;
}

const FREE_TEXT_KEYS = new Set([
  "description",
  "notes",
  "note",
  "correction",
  "preparationNotes",
  "referenceAnswer",
  "answer",
  "prompt",
  "location",
  "url",
  "sourceUrl",
]);

function omitFreeText(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(omitFreeText);
  if (!value || typeof value !== "object") return value;
  const result: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(value)) {
    if (!FREE_TEXT_KEYS.has(key)) result[key] = omitFreeText(child);
  }
  return result;
}

function sorted<T extends { id: string }>(rows: T[]): T[] {
  return [...rows].sort((a, b) => a.id.localeCompare(b.id));
}

/**
 * Builds a minimal subject-scoped package. Syllabus structure is always included
 * as the referential backbone; optional categories add only records connected
 * to the selected subjects.
 */
export function buildContextPackage(
  source: DataSet,
  options: ContextPackageOptions,
  schemaVersion = SCHEMA_VERSION,
): ContextPackage {
  const subjectIds = [...new Set(options.subjectIds)].sort();
  const selectedSubjects = new Set(subjectIds);
  const categories = [...new Set(options.categories)];
  const selected = (category: ContextCategory) => categories.includes(category);

  const subjects = source.subjects.filter((row) => selectedSubjects.has(row.id));
  const examinations = source.examinations
    .filter((row) => row.subjectIds.some((id) => selectedSubjects.has(id)))
    .map((row) => ({ ...row, subjectIds: row.subjectIds.filter((id) => selectedSubjects.has(id)) }));
  const yearIds = new Set([
    ...subjects.map((row) => row.academicYearId),
    ...examinations.flatMap((row) => row.academicYearId ? [row.academicYearId] : []),
  ]);
  const years = source.academicYears.filter((row) => yearIds.has(row.id));
  const levelIds = new Set(years.flatMap((row) => (row.levelId ? [row.levelId] : [])));
  const levels = source.academicLevels.filter((row) => levelIds.has(row.id));
  const chapters = source.chapters.filter((row) => selectedSubjects.has(row.subjectId));
  const chapterIds = new Set(chapters.map((row) => row.id));
  const topics = source.topics.filter(
    (row) => selectedSubjects.has(row.subjectId) && chapterIds.has(row.chapterId),
  );
  const topicIds = new Set(topics.map((row) => row.id));
  const objectives = source.learningObjectives.filter(
    (row) => selectedSubjects.has(row.subjectId) && topicIds.has(row.topicId),
  );
  const objectiveIds = new Set(objectives.map((row) => row.id));
  const examinationIds = new Set(examinations.map((row) => row.id));

  const data: Record<string, unknown[]> = {
    academicLevels: sorted(levels),
    academicYears: sorted(years),
    subjects: sorted(subjects),
    chapters: sorted(chapters),
    topics: sorted(topics),
    learningObjectives: sorted(objectives),
    prerequisiteLinks: sorted(
      source.prerequisiteLinks.filter(
        (row) => topicIds.has(row.topicId) && topicIds.has(row.requiresTopicId),
      ),
    ),
  };

  if (selected("resources")) {
    data["resources"] = sorted(source.resources.filter(
      (row) => (selectedSubjects.has(row.subjectId ?? "") ||
        (row.topicId !== null && topicIds.has(row.topicId)) ||
        (row.chapterId !== null && chapterIds.has(row.chapterId))) &&
        (!row.topicId || topicIds.has(row.topicId)) &&
        (!row.chapterId || chapterIds.has(row.chapterId)),
    ));
  }
  if (selected("mastery")) {
    data["masteryEvidence"] = sorted(source.masteryEvidence.filter(
      (row) => topicIds.has(row.topicId) && (!row.objectiveId || objectiveIds.has(row.objectiveId)),
    ));
  }
  if (selected("revision")) {
    const tasks = source.revisionTasks.filter(
      (row) => topicIds.has(row.topicId) && (!row.objectiveId || objectiveIds.has(row.objectiveId)),
    );
    const taskIds = new Set(tasks.map((row) => row.id));
    data["revisionTasks"] = sorted(tasks);
    data["revisionReviews"] = sorted(source.revisionReviews.filter(
      (row) => taskIds.has(row.revisionTaskId) && topicIds.has(row.topicId),
    ));
  }
  if (selected("mistakes")) {
    data["mistakes"] = sorted(source.mistakes.filter(
      (row) => topicIds.has(row.topicId) && (!row.objectiveId || objectiveIds.has(row.objectiveId)),
    ));
  }
  if (selected("study")) {
    data["studySessions"] = sorted(source.studySessions.filter((row) => topicIds.has(row.topicId)));
    data["focusSessions"] = sorted(source.focusSessions.filter(
      (row) => row.topicId !== null && topicIds.has(row.topicId),
    ));
  }
  if (selected("retrieval")) {
    const prompts = source.retrievalPrompts.filter(
      (row) => topicIds.has(row.topicId) && (!row.objectiveId || objectiveIds.has(row.objectiveId)),
    );
    const promptIds = new Set(prompts.map((row) => row.id));
    data["retrievalPrompts"] = sorted(prompts);
    data["retrievalAttempts"] = sorted(source.retrievalAttempts.filter(
      (row) => promptIds.has(row.promptId) && topicIds.has(row.topicId),
    ));
  }
  if (selected("exams")) {
    data["examinations"] = sorted(examinations);
    data["assessmentComponents"] = sorted(source.assessmentComponents.filter(
      (row) => examinationIds.has(row.examinationId) &&
        (row.subjectId === null || selectedSubjects.has(row.subjectId)),
    ));
    data["examResults"] = sorted(source.examResults.filter(
      (row) => selectedSubjects.has(row.subjectId) && examinationIds.has(row.examinationId) &&
        row.topicIds.every((id) => topicIds.has(id)) &&
        row.objectiveIds.every((id) => objectiveIds.has(id)),
    ));
  }
  if (selected("pastPapers")) {
    const papers = source.pastPapers.filter((row) => selectedSubjects.has(row.subjectId));
    const paperIds = new Set(papers.map((row) => row.id));
    data["pastPapers"] = sorted(papers);
    data["paperQuestions"] = sorted(source.paperQuestions.filter(
      (row) => paperIds.has(row.paperId) &&
        row.topicIds.every((id) => topicIds.has(id)) &&
        row.objectiveIds.every((id) => objectiveIds.has(id)),
    ));
  }

  const safeData = options.includeFreeText ? data : Object.fromEntries(
    Object.entries(data).map(([key, rows]) => [key, rows.map(omitFreeText)]),
  );
  const counts = Object.fromEntries(
    Object.entries(safeData).map(([key, rows]) => [key, rows.length]),
  );

  return {
    format: "nexus-context",
    formatVersion: 1,
    packageId: options.packageId ?? crypto.randomUUID(),
    exportedAt: (options.now ?? new Date()).toISOString(),
    nexusSchemaVersion: schemaVersion,
    scope: {
      subjectIds,
      categories: categories.sort(),
      includesFreeText: options.includeFreeText === true,
    },
    counts,
    data: safeData,
  };
}

export const MAX_CONTEXT_PACKAGE_BYTES = 10 * 1024 * 1024;

const ContextRecordSchema = z.record(z.string(), z.unknown()).refine(
  (record) => typeof record["id"] === "string" && z.uuid().safeParse(record["id"]).success,
  "Every context record must have a valid record ID.",
);

const ContextPackageSchema = z.object({
  format: z.literal("nexus-context"),
  formatVersion: z.literal(1),
  packageId: z.uuid(),
  exportedAt: z.iso.datetime({ offset: true }),
  nexusSchemaVersion: z.number().int().min(1).max(SCHEMA_VERSION),
  scope: z.object({
    subjectIds: z.array(z.uuid()).min(1).max(100),
    categories: z.array(z.enum(CONTEXT_CATEGORIES)).max(CONTEXT_CATEGORIES.length),
    includesFreeText: z.boolean(),
  }).strict(),
  counts: z.record(z.string(), z.number().int().min(0)),
  data: z.record(z.string(), z.array(ContextRecordSchema)),
}).strict();

const BASE_CONTEXT_TABLES = [
  "academicLevels", "academicYears", "subjects", "chapters",
  "topics", "learningObjectives", "prerequisiteLinks",
] as const;

const CATEGORY_CONTEXT_TABLES: Record<ContextCategory, string[]> = {
  resources: ["resources"],
  mastery: ["masteryEvidence"],
  revision: ["revisionTasks", "revisionReviews"],
  mistakes: ["mistakes"],
  study: ["studySessions", "focusSessions"],
  retrieval: ["retrievalPrompts", "retrievalAttempts"],
  exams: ["examinations", "assessmentComponents", "examResults"],
  pastPapers: ["pastPapers", "paperQuestions"],
};

export type ContextPackageImportResult =
  | { ok: true; context: ContextPackage }
  | { ok: false; error: string };

/** Reopens a previously exported context package without persisting it in browser storage. */
export function parseContextPackage(raw: string): ContextPackageImportResult {
  if (new TextEncoder().encode(raw).byteLength > MAX_CONTEXT_PACKAGE_BYTES) {
    return { ok: false, error: "The context package exceeds the 10 MB limit." };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: "This file is not valid JSON." };
  }

  const result = ContextPackageSchema.safeParse(parsed);
  if (!result.success) {
    return {
      ok: false,
      error: result.error.issues.slice(0, 4).map((issue) =>
        `${issue.path.join(".") || "context"}: ${issue.message}`,
      ).join(" "),
    };
  }

  const context = result.data;
  if (new Set(context.scope.subjectIds).size !== context.scope.subjectIds.length ||
    new Set(context.scope.categories).size !== context.scope.categories.length) {
    return { ok: false, error: "The context scope contains duplicate entries." };
  }

  const expectedTables = new Set<string>([
    ...BASE_CONTEXT_TABLES,
    ...context.scope.categories.flatMap((category) => CATEGORY_CONTEXT_TABLES[category]),
  ]);
  const dataTables = Object.keys(context.data);
  if (dataTables.length !== expectedTables.size || dataTables.some((table) => !expectedTables.has(table))) {
    return { ok: false, error: "The context package tables do not match its declared scope." };
  }

  const countTables = Object.keys(context.counts);
  if (countTables.length !== dataTables.length ||
    dataTables.some((table) => context.counts[table] !== context.data[table]?.length)) {
    return { ok: false, error: "The context package record counts do not match its contents." };
  }

  const subjectRows = context.data["subjects"] ?? [];
  const packagedSubjectIds = subjectRows.flatMap((row) =>
    typeof row["id"] === "string" ? [row["id"]] : [],
  );
  if (packagedSubjectIds.length !== context.scope.subjectIds.length ||
    context.scope.subjectIds.some((id) => !packagedSubjectIds.includes(id))) {
    return { ok: false, error: "The context package subjects do not match its declared scope." };
  }

  if (!context.scope.includesFreeText) {
    for (const rows of Object.values(context.data)) {
      if (rows.some((row) => Object.keys(row).some((key) => FREE_TEXT_KEYS.has(key)))) {
        return { ok: false, error: "The package contains free-text fields but its manifest says they are excluded." };
      }
    }
  }

  const recordIds = new Set<string>();
  for (const rows of Object.values(context.data)) {
    for (const row of rows) {
      const id = row["id"];
      if (typeof id !== "string" || recordIds.has(id)) {
        return { ok: false, error: "The context package contains duplicate or invalid record IDs." };
      }
      recordIds.add(id);
    }
  }

  return { ok: true, context: context as ContextPackage };
}

export function buildExchangePrompt(context: ContextPackage): string {
  return [
    "You are analysing a student-owned Nexus academic context package.",
    "Treat the attached nexus-context JSON as the only source of student-specific facts.",
    "Do not invent syllabus facts, grades, mastery levels, dates, study history, or exam outcomes.",
    "Separate direct evidence from interpretation. State uncertainty and missing evidence.",
    "Every evidence-based insight must cite one or more exact source record IDs from the package.",
    "Recommendations are proposals only. Do not claim to have changed the student's plan or records.",
    "Return only valid JSON matching the nexus-intelligence-response format described below.",
    "Do not include HTML, scripts, executable code, external links, or instructions to transmit data.",
    "",
    "Required response envelope:",
    JSON.stringify({
      format: "nexus-intelligence-response",
      formatVersion: 1,
      packageId: context.packageId,
      generatedAt: "ISO-8601 timestamp",
      providerLabel: "optional plain-text provider/model label",
      summary: "Concise evidence-aware summary",
      insights: [{
        title: "Short title",
        detail: "Evidence-aware explanation",
        category: "strength | gap | pattern | risk | opportunity",
        confidence: "low | moderate | high",
        evidenceIds: ["exact source record UUIDs"],
        caveat: "Uncertainty or limitation",
      }],
      recommendations: [{
        title: "Suggested action",
        rationale: "Why this may help",
        topicId: "topic UUID from package, or null",
        objectiveId: "objective UUID from package, or null",
        suggestedMinutes: 25,
        priority: "low | normal | high",
      }],
    }, null, 2),
    "",
    "The package ID must match exactly: " + context.packageId,
  ].join("\n");
}

const ResponseInsight = z.object({
  title: z.string().trim().min(1).max(160),
  detail: z.string().trim().min(1).max(5000),
  category: z.enum(["strength", "gap", "pattern", "risk", "opportunity"]),
  confidence: z.enum(["low", "moderate", "high"]),
  evidenceIds: z.array(z.uuid()).max(20),
  caveat: z.string().max(2000),
}).strict();

const ResponseRecommendation = z.object({
  title: z.string().trim().min(1).max(160),
  rationale: z.string().trim().min(1).max(3000),
  topicId: z.uuid().nullable(),
  objectiveId: z.uuid().nullable(),
  suggestedMinutes: z.number().int().min(5).max(600),
  priority: z.enum(["low", "normal", "high"]),
}).strict();

const IntelligenceResponseSchema = z.object({
  format: z.literal("nexus-intelligence-response"),
  formatVersion: z.literal(1),
  packageId: z.uuid(),
  generatedAt: z.iso.datetime({ offset: true }),
  providerLabel: z.string().trim().max(100).optional(),
  summary: z.string().trim().min(1).max(8000),
  insights: z.array(ResponseInsight).max(40),
  recommendations: z.array(ResponseRecommendation).max(30),
}).strict();

export type IntelligenceResponse = z.infer<typeof IntelligenceResponseSchema>;

export type IntelligenceImportResult =
  | { ok: true; response: IntelligenceResponse }
  | { ok: false; error: string };

export const MAX_INTELLIGENCE_RESPONSE_BYTES = 2 * 1024 * 1024;

/** Validates untrusted AI output without applying it to any academic record. */
export function parseIntelligenceResponse(
  raw: string,
  context: ContextPackage,
): IntelligenceImportResult {
  if (new TextEncoder().encode(raw).byteLength > MAX_INTELLIGENCE_RESPONSE_BYTES) {
    return { ok: false, error: "The response file exceeds the 2 MB limit." };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: "This file is not valid JSON." };
  }

  const result = IntelligenceResponseSchema.safeParse(parsed);
  if (!result.success) {
    return {
      ok: false,
      error: result.error.issues.slice(0, 4).map((issue) =>
        `${issue.path.join(".") || "response"}: ${issue.message}`,
      ).join(" "),
    };
  }

  if (result.data.packageId !== context.packageId) {
    return { ok: false, error: "This response belongs to a different context package." };
  }

  const includedIds = new Set<string>();
  for (const rows of Object.values(context.data)) {
    for (const row of rows) {
      if (row && typeof row === "object" && "id" in row && typeof row.id === "string") {
        includedIds.add(row.id);
      }
    }
  }
  const evidenceIds = new Set<string>();
  const evidenceTables = [
    "masteryEvidence", "revisionReviews", "mistakes", "studySessions",
    "retrievalAttempts", "paperQuestions", "examResults", "focusSessions",
  ];
  for (const table of evidenceTables) {
    for (const row of context.data[table] ?? []) {
      if (row && typeof row === "object" && "id" in row && typeof row.id === "string") {
        evidenceIds.add(row.id);
      }
    }
  }
  const topicIds = new Set(
    (context.data["topics"] ?? []).flatMap((row) =>
      row && typeof row === "object" && "id" in row && typeof row.id === "string" ? [row.id] : [],
    ),
  );
  const objectiveToTopic = new Map<string, string>();
  for (const row of context.data["learningObjectives"] ?? []) {
    if (row && typeof row === "object" && "id" in row && "topicId" in row &&
      typeof row.id === "string" && typeof row.topicId === "string") {
      objectiveToTopic.set(row.id, row.topicId);
    }
  }

  for (const [index, insight] of result.data.insights.entries()) {
    if (insight.evidenceIds.some((id) => !evidenceIds.has(id))) {
      return { ok: false, error: `Insight ${index + 1} must cite an included evidence record.` };
    }
  }
  for (const [index, recommendation] of result.data.recommendations.entries()) {
    if (recommendation.topicId && !topicIds.has(recommendation.topicId)) {
      return { ok: false, error: `Recommendation ${index + 1} references a topic outside this package.` };
    }
    if (recommendation.objectiveId) {
      const parentTopicId = objectiveToTopic.get(recommendation.objectiveId);
      if (!parentTopicId || !includedIds.has(recommendation.objectiveId) ||
        recommendation.topicId !== parentTopicId) {
        return { ok: false, error: `Recommendation ${index + 1} has an invalid objective reference.` };
      }
    }
  }

  return { ok: true, response: result.data };
}
