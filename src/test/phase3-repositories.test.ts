import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { NexusDatabase, setDbForTests } from "@/data/db";
import { buildBackup, parseBackup } from "@/domain/backup";
import { DEFAULT_SETTINGS, emptyDataSet } from "@/domain/schemas";
import { levelsRepo, yearsRepo, subjectsRepo, chaptersRepo, topicsRepo, objectivesRepo, retrievalPromptsRepo, pastPapersRepo, paperQuestionsRepo, examsRepo, componentsRepo, examResultsRepo, focusSessionsRepo } from "@/data/repository";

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
    const secondChapter = await chaptersRepo.create({ subjectId: subject.id, title: "Company accounts", description: "", order: 2 });
    const secondTopic = await topicsRepo.create({ subjectId: subject.id, chapterId: secondChapter.id, title: "Share capital", notes: "", order: 1 });
    const secondObjective = await objectivesRepo.create({ subjectId: subject.id, topicId: secondTopic.id, text: "Explain share capital", order: 1 });
    const mappedQuestion = await paperQuestionsRepo.create({
      paperId: paper.id, questionNumber: "Q3", subQuestion: "",
      prompt: "Analyse the accounting treatment and explain the capital structure.", marks: 10,
      difficulty: "challenging", questionType: "long_answer", topicIds: [topic.id, secondTopic.id],
      objectiveIds: [objective.id, secondObjective.id], notes: "",
    });
    expect(mappedQuestion.topicIds).toHaveLength(2);
    expect(mappedQuestion.objectiveIds).toHaveLength(2);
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

  it("records component-level exam results with validated syllabus coverage", async () => {
    const { subject, topic, objective } = await makeSubject();
    const exam = await examsRepo.create({
      title: "Accountancy terminal", kind: "terminal", academicYearId: null,
      subjectIds: [subject.id], startDate: "2026-12-20", endDate: null, startTime: null,
      location: "", resultScale: "marks", passPercentage: 40, preparationNotes: "",
    });
    const component = await componentsRepo.create({
      examinationId: exam.id, subjectId: subject.id, name: "Written", maxMarks: 100,
      passMarks: 40, weightPercent: 100, order: 1,
    });
    const result = await examResultsRepo.create({
      examinationId: exam.id, subjectId: subject.id, componentId: component.id,
      satAt: "2026-12-20T04:00:00.000Z", marksAwarded: 76, maxMarks: 100,
      grade: "A", topicIds: [topic.id], objectiveIds: [objective.id], notes: "Good method, improve presentation.",
    });
    expect(result.marksAwarded).toBe(76);
    expect((await examResultsRepo.list())[0]?.id).toBe(result.id);
    await expect(examResultsRepo.create({
      examinationId: exam.id, subjectId: subject.id, componentId: component.id,
      satAt: "2026-12-20T04:00:00.000Z", marksAwarded: 76, maxMarks: 90,
      grade: "", topicIds: [], objectiveIds: [], notes: "",
    })).rejects.toThrow("Full marks must match");
    await expect(examResultsRepo.create({
      examinationId: exam.id, subjectId: subject.id, componentId: component.id,
      satAt: "2026-12-20T04:00:00.000Z", marksAwarded: 80, maxMarks: 100,
      grade: "", topicIds: [], objectiveIds: [], notes: "",
    })).rejects.toThrow("already exists");
    await expect(componentsRepo.remove(component.id)).rejects.toThrow("recorded results");
  });

  it("prevents mixing overall and component results for the same exam subject", async () => {
    const { subject } = await makeSubject();
    const exam = await examsRepo.create({
      title: "Business test", kind: "unit_test", academicYearId: null, subjectIds: [subject.id],
      startDate: "2026-12-21", endDate: null, startTime: null, location: "",
      resultScale: "marks", passPercentage: null, preparationNotes: "",
    });
    await examResultsRepo.create({
      examinationId: exam.id, subjectId: subject.id, componentId: null,
      satAt: "2026-12-21T04:00:00.000Z", marksAwarded: 32, maxMarks: 50,
      grade: "", topicIds: [], objectiveIds: [], notes: "",
    });
    await expect(examResultsRepo.create({
      examinationId: exam.id, subjectId: subject.id, componentId: null,
      satAt: "2026-12-21T04:00:00.000Z", marksAwarded: 35, maxMarks: 50,
      grade: "", topicIds: [], objectiveIds: [], notes: "",
    })).rejects.toThrow("already exists");
  });

  it("allows a past focus session to be logged manually", async () => {
    const { topic } = await makeSubject();
    const row = await focusSessionsRepo.logManual({
      topicId: topic.id, plannedMinutes: 35, startedAt: "2026-12-24T08:00:00.000Z",
      endedAt: "2026-12-24T08:45:00.000Z", actualMinutes: 35, interruptionCount: 2, notes: "Timer was not running.",
    });
    expect(row.status).toBe("completed");
    expect(row.actualMinutes).toBe(35);
    expect(row.interruptionCount).toBe(2);
  });

  it("tracks focus sessions and permits only one active timer", async () => {
    const { topic } = await makeSubject();
    const session = await focusSessionsRepo.start({
      topicId: topic.id, plannedMinutes: 25, startedAt: "2026-12-25T10:00:00.000Z", notes: "Closed-book practice",
    });
    await expect(focusSessionsRepo.start({
      topicId: null, plannedMinutes: 15, startedAt: "2026-12-25T10:01:00.000Z", notes: "",
    })).rejects.toThrow("Finish the active focus session");
    const finished = await focusSessionsRepo.finish(session.id, "2026-12-25T10:25:00.000Z", 1, "One interruption");
    expect(finished.actualMinutes).toBe(25);
    expect(finished.status).toBe("completed");
  });

  it("can finish a persisted focus timer after an overnight or multi-day gap", async () => {
    const { topic } = await makeSubject();
    const session = await focusSessionsRepo.start({
      topicId: topic.id,
      plannedMinutes: 25,
      startedAt: "2026-12-20T04:00:00.000Z",
      notes: "Timer persisted while the app was closed",
    });
    const finished = await focusSessionsRepo.finish(
      session.id,
      "2026-12-21T05:00:00.000Z",
      3,
      "Resumed after more than 24 hours",
    );
    expect(finished.actualMinutes).toBe(1500);
    expect(finished.status).toBe("completed");
  });

  it("rejects cross-subject exam-result mappings during backup parsing", () => {
    const data = emptyDataSet();
    const stamp = "2026-12-25T00:00:00.000Z";
    data.academicYears.push({ id: "10000000-0000-4000-8000-000000000001", name: "2083", levelId: null, startDate: null, endDate: null, notes: "", createdAt: stamp, updatedAt: stamp, archivedAt: null });
    data.subjects.push(
      { id: "20000000-0000-4000-8000-000000000001", academicYearId: data.academicYears[0]!.id, name: "Accountancy", code: "", description: "", createdAt: stamp, updatedAt: stamp, archivedAt: null },
      { id: "20000000-0000-4000-8000-000000000002", academicYearId: data.academicYears[0]!.id, name: "Economics", code: "", description: "", createdAt: stamp, updatedAt: stamp, archivedAt: null },
    );
    data.examinations.push({
      id: "30000000-0000-4000-8000-000000000001", title: "Accountancy test", kind: "unit_test",
      academicYearId: null, subjectIds: [data.subjects[0]!.id], startDate: "2026-12-20", endDate: null,
      startTime: null, location: "", resultScale: "marks", passPercentage: null, preparationNotes: "",
      createdAt: stamp, updatedAt: stamp,
    });
    data.topics.push({
      id: "40000000-0000-4000-8000-000000000001", subjectId: data.subjects[1]!.id,
      chapterId: "50000000-0000-4000-8000-000000000001", title: "Demand", notes: "", order: 1,
      createdAt: stamp, updatedAt: stamp, archivedAt: null,
    });
    data.learningObjectives.push({
      id: "60000000-0000-4000-8000-000000000001", subjectId: data.subjects[1]!.id,
      topicId: data.topics[0]!.id, text: "Explain demand", order: 1, createdAt: stamp, updatedAt: stamp, archivedAt: null,
    });
    data.examResults.push({
      id: "70000000-0000-4000-8000-000000000001", examinationId: data.examinations[0]!.id,
      subjectId: data.subjects[0]!.id, componentId: null, satAt: stamp, marksAwarded: 70, maxMarks: 100,
      grade: "", topicIds: [data.topics[0]!.id], objectiveIds: [data.learningObjectives[0]!.id],
      notes: "", createdAt: stamp, updatedAt: stamp,
    });
    const parsed = parseBackup(JSON.stringify(buildBackup(data, DEFAULT_SETTINGS, new Date(stamp))));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.backup.data.examResults).toHaveLength(0);
      expect(parsed.backup.invalid.some((row) => row.table === "examResults" && row.reason.includes("same academic context"))).toBe(true);
    }
  });

  it("adds empty exam and focus stores when migrating a schema v5 backup", () => {
    const backup = buildBackup(emptyDataSet(), DEFAULT_SETTINGS, new Date("2026-12-25T00:00:00.000Z"));
    const legacy = JSON.parse(JSON.stringify(backup)) as { schemaVersion: number; data: Record<string, unknown> };
    legacy.schemaVersion = 5;
    delete legacy.data["examResults"];
    delete legacy.data["focusSessions"];
    const parsed = parseBackup(JSON.stringify(legacy));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.backup.data.examResults).toEqual([]);
      expect(parsed.backup.data.focusSessions).toEqual([]);
      expect(parsed.backup.invalid).toEqual([]);
    }
  });

});
