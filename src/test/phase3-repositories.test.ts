import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { NexusDatabase, setDbForTests } from "@/data/db";
import { buildBackup, parseBackup } from "@/domain/backup";
import { DEFAULT_SETTINGS, emptyDataSet } from "@/domain/schemas";
import { levelsRepo, yearsRepo, subjectsRepo, chaptersRepo, topicsRepo, objectivesRepo, retrievalPromptsRepo, pastPapersRepo, paperQuestionsRepo } from "@/data/repository";

let db: NexusDatabase;
beforeEach(() => { db = new NexusDatabase("nexus-phase3-" + crypto.randomUUID()); setDbForTests(db); });
afterEach(async () => { setDbForTests(null); await db.delete(); });

async function makeSubject() {
  const level = await levelsRepo.create({ name: "Grade 12", description: "" });
  const year = await yearsRepo.create({ name: "2083", levelId: level.id, startDate: null, endDate: null, notes: "" });
  const subject = await subjectsRepo.create({ academicYearId: year.id, name: "Accountancy", code: "", description: "" });
  const chapter = await chaptersRepo.create({ subjectId: subject.id, title: "Final accounts", description: "", order: 1 });
  const topic = await topicsRepo.create({ subjectId: subject.id, chapterId: chapter.id, title: "Trading account", notes: "", order: 1 });
  const objective = await objectivesRepo.create({ subjectId: subject.id, topicId: topic.id, text: "Prepare a trading account", order: 1 });
  return { subject, topic, objective };
}

describe("Phase 3 local repositories", () => {
  it("records retrieval attempts as history and updates the next due date", async () => {
    const { topic, objective } = await makeSubject();
    const prompt = await retrievalPromptsRepo.create({
      topicId: topic.id, objectiveId: objective.id, title: "Trading account recall",
      prompt: "Explain the purpose and structure of a trading account.", referenceAnswer: "A trading account calculates gross profit.",
      promptType: "free_recall", intervalDays: 0, dueAt: "2026-12-25T09:00:00.000Z",
      lastAttemptAt: null, lastOutcome: null, status: "active",
    });
    const attempt = await retrievalPromptsRepo.recordAttempt({
      promptId: prompt.id, topicId: topic.id, objectiveId: objective.id,
      attemptedAt: "2026-12-25T10:00:00.000Z", answer: "It calculates gross profit.",
      confidence: 4, outcome: "good", notes: "Recalled the main purpose.",
    });
    const updated = (await retrievalPromptsRepo.list()).find((item) => item.id === prompt.id);
    expect(attempt.intervalDays).toBe(2);
    expect(updated?.intervalDays).toBe(2);
    expect(updated?.dueAt).toBe("2026-12-27T10:00:00.000Z");
    expect(await retrievalPromptsRepo.attempts(prompt.id)).toHaveLength(1);
  });

  it("rejects retrieval prompts whose objective belongs to another topic", async () => {
    const { subject, topic } = await makeSubject();
    const chapter = await chaptersRepo.create({ subjectId: subject.id, title: "Company accounts", description: "", order: 2 });
    const otherTopic = await topicsRepo.create({ subjectId: subject.id, chapterId: chapter.id, title: "Shares", notes: "", order: 1 });
    const objective = await objectivesRepo.create({ subjectId: subject.id, topicId: topic.id, text: "Trading objective", order: 1 });
    await expect(retrievalPromptsRepo.create({
      topicId: otherTopic.id, objectiveId: objective.id, title: "Invalid link", prompt: "Question?",
      referenceAnswer: "", promptType: "explain", intervalDays: 0, dueAt: "2026-12-25T09:00:00.000Z",
      lastAttemptAt: null, lastOutcome: null, status: "active",
    })).rejects.toThrow();
  });

  it("catalogues past papers and validates question-to-syllabus mappings", async () => {
    const { subject, topic, objective } = await makeSubject();
    const paper = await pastPapersRepo.create({
      subjectId: subject.id, title: "Grade 12 Accountancy 2082", examinationKind: "board",
      year: 2025, session: "Annual", paperCode: "ACC-12", sourceUrl: "", notes: "", archivedAt: null,
    });
    const question = await paperQuestionsRepo.create({
      paperId: paper.id, questionNumber: "Q1", subQuestion: "a",
      prompt: "Prepare the trading account from the following information.", marks: 8,
      difficulty: "standard", questionType: "numerical", topicIds: [topic.id],
      objectiveIds: [objective.id], notes: "",
    });
    expect((await paperQuestionsRepo.list(paper.id))[0]?.id).toBe(question.id);
    const otherLevel = await levelsRepo.create({ name: "A Level", description: "" });
    const otherYear = await yearsRepo.create({ name: "2084", levelId: otherLevel.id, startDate: null, endDate: null, notes: "" });
    const otherSubject = await subjectsRepo.create({ academicYearId: otherYear.id, name: "Business Studies", code: "", description: "" });
    await expect(pastPapersRepo.update(paper.id, {
      subjectId: otherSubject.id, title: paper.title, examinationKind: paper.examinationKind,
      year: paper.year, session: paper.session, paperCode: paper.paperCode,
      sourceUrl: paper.sourceUrl, notes: paper.notes, archivedAt: paper.archivedAt,
    })).rejects.toThrow("cannot be moved");
    await expect(paperQuestionsRepo.create({
      paperId: paper.id, questionNumber: "Q2", subQuestion: "",
      prompt: "Unmapped question", marks: 5, difficulty: "unrated", questionType: "short_answer",
      topicIds: [], objectiveIds: [objective.id], notes: "",
    })).rejects.toThrow();
  });

  it("adds empty Phase 3 stores when migrating a schema v4 backup", () => {
    const backup = buildBackup(emptyDataSet(), DEFAULT_SETTINGS, new Date("2026-12-25T00:00:00.000Z"));
    const legacy = JSON.parse(JSON.stringify(backup)) as { schemaVersion: number; data: Record<string, unknown> };
    legacy.schemaVersion = 4;
    delete legacy.data["retrievalPrompts"];
    delete legacy.data["retrievalAttempts"];
    delete legacy.data["pastPapers"];
    delete legacy.data["paperQuestions"];
    const parsed = parseBackup(JSON.stringify(legacy));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.backup.data.retrievalPrompts).toEqual([]);
      expect(parsed.backup.data.retrievalAttempts).toEqual([]);
      expect(parsed.backup.data.pastPapers).toEqual([]);
      expect(parsed.backup.data.paperQuestions).toEqual([]);
      expect(parsed.backup.invalid).toEqual([]);
    }
  });

});
