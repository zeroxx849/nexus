import { describe, expect, it } from "vitest";
import { emptyDataSet } from "@/domain/schemas";
import {
  buildContextPackage,
  buildExchangePrompt,
  parseContextPackage,
  parseIntelligenceResponse,
} from "@/domain/intelligence-exchange";

const ids = {
  year: "10000000-0000-4000-8000-000000000001",
  subject: "20000000-0000-4000-8000-000000000001",
  chapter: "30000000-0000-4000-8000-000000000001",
  topic: "40000000-0000-4000-8000-000000000001",
  objective: "50000000-0000-4000-8000-000000000001",
  evidence: "60000000-0000-4000-8000-000000000001",
  mistake: "70000000-0000-4000-8000-000000000001",
  otherSubject: "80000000-0000-4000-8000-000000000001",
  resource: "90000000-0000-4000-8000-000000000001",
  otherYear: "a0000000-0000-4000-8000-000000000001",
  examination: "b0000000-0000-4000-8000-000000000001",
};

function fixture() {
  const data = emptyDataSet();
  const stamp = "2026-12-25T00:00:00.000Z";
  data.academicYears.push({
    id: ids.year, name: "2083", levelId: null, startDate: null, endDate: null, notes: "Year note",
    createdAt: stamp, updatedAt: stamp, archivedAt: null,
  });
  data.academicYears.push({
    id: ids.otherYear, name: "2082", levelId: null, startDate: null, endDate: null, notes: "",
    createdAt: stamp, updatedAt: stamp, archivedAt: null,
  });
  data.subjects.push(
    { id: ids.subject, academicYearId: ids.year, name: "Accountancy", code: "ACC", description: "Subject notes",
      createdAt: stamp, updatedAt: stamp, archivedAt: null },
    { id: ids.otherSubject, academicYearId: ids.year, name: "Economics", code: "ECO", description: "",
      createdAt: stamp, updatedAt: stamp, archivedAt: null },
  );
  data.examinations.push({
    id: ids.examination, title: "Multi-subject terminal", kind: "terminal", academicYearId: ids.otherYear,
    subjectIds: [ids.subject, ids.otherSubject], startDate: "2026-12-20", endDate: null, startTime: null,
    location: "", resultScale: "marks", passPercentage: 40, preparationNotes: "",
    createdAt: stamp, updatedAt: stamp,
  });
  data.chapters.push({
    id: ids.chapter, subjectId: ids.subject, title: "Financial statements", description: "Chapter notes",
    order: 1, createdAt: stamp, updatedAt: stamp, archivedAt: null,
  });
  data.topics.push({
    id: ids.topic, subjectId: ids.subject, chapterId: ids.chapter, title: "Trading account",
    notes: "Private topic note", order: 1, createdAt: stamp, updatedAt: stamp, archivedAt: null,
  });
  data.learningObjectives.push({
    id: ids.objective, subjectId: ids.subject, topicId: ids.topic, text: "Prepare a trading account",
    order: 1, createdAt: stamp, updatedAt: stamp, archivedAt: null,
  });
  data.resources.push({
    id: ids.resource, title: "Course website", kind: "website", url: "https://example.test/private-token",
    location: "Personal bookmark", notes: "Resource note", subjectId: ids.subject, chapterId: ids.chapter,
    topicId: ids.topic, createdAt: stamp, updatedAt: stamp, archivedAt: null,
  });
  data.masteryEvidence.push({
    id: ids.evidence, topicId: ids.topic, objectiveId: ids.objective, dimension: "application",
    level: 3, evidenceType: "practice_question", occurredAt: stamp, notes: "Worked through a question",
    createdAt: stamp, updatedAt: stamp,
  });
  data.mistakes.push({
    id: ids.mistake, topicId: ids.topic, objectiveId: ids.objective, title: "Incorrect closing stock",
    description: "Forgot to adjust closing stock", cause: "concept_gap", correction: "Include closing stock",
    status: "open", followUpAt: null, createdAt: stamp, updatedAt: stamp,
  });
  return data;
}

describe("Nexus Intelligence Exchange", () => {
  it("builds a selected-subject package with a syllabus relationship backbone", () => {
    const context = buildContextPackage(fixture(), {
      subjectIds: [ids.subject], categories: ["mastery"], packageId: ids.evidence,
      now: new Date("2026-12-25T00:00:00.000Z"),
    });
    expect(context.format).toBe("nexus-context");
    expect(context.data["subjects"]).toHaveLength(1);
    expect(context.data["topics"]).toHaveLength(1);
    expect(context.data["learningObjectives"]).toHaveLength(1);
    expect(context.data["masteryEvidence"]).toHaveLength(1);
    expect(context.data["mistakes"]).toBeUndefined();
    expect(context.counts["masteryEvidence"]).toBe(1);
    expect(context.scope.includesFreeText).toBe(false);
  });

  it("keeps exam packages scoped to selected subjects and includes the exam academic year", () => {
    const context = buildContextPackage(fixture(), {
      subjectIds: [ids.subject], categories: ["exams"], packageId: ids.evidence,
    });
    const exam = context.data["examinations"]?.[0] as { subjectIds: string[] } | undefined;
    expect(exam?.subjectIds).toEqual([ids.subject]);
    expect(context.data["academicYears"]?.some((row) =>
      (row as { id: string }).id === ids.otherYear,
    )).toBe(true);
  });

  it("excludes free-text fields by default and includes them only with explicit opt-in", () => {
    const data = fixture();
    const safe = buildContextPackage(data, {
      subjectIds: [ids.subject], categories: ["resources", "mastery", "mistakes"], packageId: ids.evidence,
    });
    expect(safe.data["topics"]?.[0]).not.toHaveProperty("notes");
    expect(safe.data["masteryEvidence"]?.[0]).not.toHaveProperty("notes");
    expect(safe.data["mistakes"]?.[0]).not.toHaveProperty("description");
    expect(safe.data["mistakes"]?.[0]).not.toHaveProperty("correction");
    expect(safe.data["resources"]?.[0]).not.toHaveProperty("url");
    expect(safe.data["resources"]?.[0]).not.toHaveProperty("location");

    const optedIn = buildContextPackage(data, {
      subjectIds: [ids.subject], categories: ["resources", "mastery", "mistakes"], includeFreeText: true,
      packageId: ids.evidence,
    });
    expect(optedIn.data["topics"]?.[0]).toHaveProperty("notes", "Private topic note");
    expect(optedIn.data["resources"]?.[0]).toHaveProperty("url", "https://example.test/private-token");
    expect(optedIn.scope.includesFreeText).toBe(true);
  });

  it("reopens a previously exported context package with its original package ID", () => {
    const context = buildContextPackage(fixture(), {
      subjectIds: [ids.subject], categories: ["mastery", "resources"], packageId: ids.evidence,
    });
    const parsed = parseContextPackage(JSON.stringify(context));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.context.packageId).toBe(context.packageId);
      expect(parsed.context.counts["resources"]).toBe(1);
    }
  });

  it("rejects context packages with inconsistent manifests or unsupported tables", () => {
    const context = buildContextPackage(fixture(), {
      subjectIds: [ids.subject], categories: ["mastery"], packageId: ids.evidence,
    });
    const wrongCount = JSON.parse(JSON.stringify(context)) as typeof context;
    wrongCount.counts["topics"] = 99;
    expect(parseContextPackage(JSON.stringify(wrongCount))).toMatchObject({
      ok: false, error: expect.stringContaining("counts"),
    });
    const unexpectedTable = JSON.parse(JSON.stringify(context)) as typeof context;
    unexpectedTable.data["unexpected"] = [];
    expect(parseContextPackage(JSON.stringify(unexpectedTable))).toMatchObject({
      ok: false, error: expect.stringContaining("tables"),
    });
    const hiddenNote = JSON.parse(JSON.stringify(context)) as typeof context;
    const topicRecord = hiddenNote.data["topics"]?.[0] as Record<string, unknown>;
    hiddenNote.data["topics"] = [{ ...topicRecord, notes: "must not be present" }];
    expect(parseContextPackage(JSON.stringify(hiddenNote))).toMatchObject({
      ok: false, error: expect.stringContaining("free-text fields"),
    });
  });

  it("creates a provider-neutral prompt tied to the exact package ID", () => {
    const context = buildContextPackage(fixture(), {
      subjectIds: [ids.subject], categories: ["mastery"], packageId: ids.evidence,
    });
    const prompt = buildExchangePrompt(context);
    expect(prompt).toContain(context.packageId);
    expect(prompt).toContain("Do not invent syllabus facts");
    expect(prompt).toContain("nexus-intelligence-response");
  });

  it("accepts a valid response that cites records in the exported package", () => {
    const context = buildContextPackage(fixture(), {
      subjectIds: [ids.subject], categories: ["mastery"], packageId: ids.evidence,
    });
    const raw = JSON.stringify({
      format: "nexus-intelligence-response",
      formatVersion: 1,
      packageId: context.packageId,
      generatedAt: "2026-12-25T01:00:00.000Z",
      providerLabel: "External assistant",
      summary: "The supplied evidence shows some applied understanding.",
      insights: [{
        title: "Applied practice recorded",
        detail: "<script>not executable</script> The record documents applied practice.",
        category: "strength",
        confidence: "moderate",
        evidenceIds: [ids.evidence],
        caveat: "One observation is not enough to establish durable mastery.",
      }],
      recommendations: [{
        title: "Repeat a closed-book question",
        rationale: "Check whether the method can be recalled independently.",
        topicId: ids.topic,
        objectiveId: ids.objective,
        suggestedMinutes: 25,
        priority: "normal",
      }],
    });
    const result = parseIntelligenceResponse(raw, context);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.response.insights[0]?.detail).toContain("<script>");
      expect(result.response.recommendations[0]?.topicId).toBe(ids.topic);
    }
  });

  it("rejects a response for another package and unknown source references", () => {
    const context = buildContextPackage(fixture(), {
      subjectIds: [ids.subject], categories: ["mastery"], packageId: ids.evidence,
    });
    const base = {
      format: "nexus-intelligence-response",
      formatVersion: 1,
      packageId: context.packageId,
      generatedAt: "2026-12-25T01:00:00.000Z",
      summary: "Summary",
      insights: [{
        title: "Insight", detail: "Detail", category: "pattern", confidence: "low",
        evidenceIds: ["90000000-0000-4000-8000-000000000001"], caveat: "",
      }],
      recommendations: [],
    };
    expect(parseIntelligenceResponse(JSON.stringify({ ...base, packageId: ids.otherSubject }), context)).toMatchObject({
      ok: false, error: expect.stringContaining("different context package"),
    });
    expect(parseIntelligenceResponse(JSON.stringify(base), context)).toMatchObject({
      ok: false, error: expect.stringContaining("evidence record"),
    });
    expect(parseIntelligenceResponse(JSON.stringify({
      ...base,
      insights: [{ title: "Insight", detail: "Detail", category: "pattern", confidence: "low", evidenceIds: [ids.topic], caveat: "" }],
    }), context)).toMatchObject({
      ok: false, error: expect.stringContaining("evidence record"),
    });
  });

  it("rejects malformed, unknown-version, and oversized responses", () => {
    const context = buildContextPackage(fixture(), {
      subjectIds: [ids.subject], categories: [], packageId: ids.evidence,
    });
    expect(parseIntelligenceResponse("{", context)).toMatchObject({ ok: false });
    expect(parseIntelligenceResponse(JSON.stringify({
      format: "nexus-intelligence-response", formatVersion: 2,
    }), context)).toMatchObject({ ok: false });
    expect(parseIntelligenceResponse(" ".repeat(2 * 1024 * 1024 + 1), context)).toMatchObject({
      ok: false, error: expect.stringContaining("2 MB"),
    });
  });

  it("rejects recommendation references outside the package", () => {
    const context = buildContextPackage(fixture(), {
      subjectIds: [ids.subject], categories: [], packageId: ids.evidence,
    });
    const result = parseIntelligenceResponse(JSON.stringify({
      format: "nexus-intelligence-response",
      formatVersion: 1,
      packageId: context.packageId,
      generatedAt: "2026-12-25T01:00:00.000Z",
      summary: "Summary",
      insights: [],
      recommendations: [{
        title: "Unrelated topic", rationale: "Rationale",
        topicId: ids.otherSubject, objectiveId: null, suggestedMinutes: 25, priority: "normal",
      }],
    }), context);
    expect(result).toMatchObject({ ok: false, error: expect.stringContaining("outside this package") });
  });
});
