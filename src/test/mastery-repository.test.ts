import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { NexusDatabase, setDbForTests } from "@/data/db";
import { levelsRepo, yearsRepo, subjectsRepo, chaptersRepo, topicsRepo, objectivesRepo, masteryEvidenceRepo } from "@/data/repository";

let db: NexusDatabase;
beforeEach(() => {
  db = new NexusDatabase(`nexus-mastery-test-${crypto.randomUUID()}`);
  setDbForTests(db);
});
afterEach(async () => {
  setDbForTests(null);
  await db.delete();
});

describe("mastery evidence repository", () => {
  it("stores dated evidence and validates topic/objective relationships", async () => {
    const level = await levelsRepo.create({ name: "Grade 12", description: "" });
    const year = await yearsRepo.create({ name: "2083", levelId: level.id, startDate: null, endDate: null, notes: "" });
    const subject = await subjectsRepo.create({ academicYearId: year.id, name: "Accountancy", code: "", description: "" });
    const chapter = await chaptersRepo.create({ subjectId: subject.id, title: "Basics", description: "", order: 1 });
    const topic = await topicsRepo.create({ subjectId: subject.id, chapterId: chapter.id, title: "Journal", notes: "", order: 1 });
    const objective = await objectivesRepo.create({ subjectId: subject.id, topicId: topic.id, text: "Record transactions", order: 1 });
    const occurredAt = "2026-12-24T08:00:00.000Z";
    const saved = await masteryEvidenceRepo.create({
      topicId: topic.id, objectiveId: objective.id, dimension: "application", level: 3,
      evidenceType: "practice_question", occurredAt, notes: "Solved independently",
    });
    expect(saved.id).toBeTruthy();
    expect((await masteryEvidenceRepo.listForTopic(topic.id))).toHaveLength(1);
    expect((await masteryEvidenceRepo.list())[0]?.id).toBe(saved.id);
    await expect(masteryEvidenceRepo.create({
      topicId: topic.id, objectiveId: null, dimension: "recall", level: 5,
      evidenceType: "closed_book_recall", occurredAt, notes: "",
    })).rejects.toThrow();
  });

  it("rejects an objective linked to a different topic", async () => {
    const level = await levelsRepo.create({ name: "Grade 11", description: "" });
    const year = await yearsRepo.create({ name: "2082", levelId: level.id, startDate: null, endDate: null, notes: "" });
    const subject = await subjectsRepo.create({ academicYearId: year.id, name: "Economics", code: "", description: "" });
    const chapter = await chaptersRepo.create({ subjectId: subject.id, title: "Basics", description: "", order: 1 });
    const first = await topicsRepo.create({ subjectId: subject.id, chapterId: chapter.id, title: "Needs", notes: "", order: 1 });
    const second = await topicsRepo.create({ subjectId: subject.id, chapterId: chapter.id, title: "Wants", notes: "", order: 2 });
    const objective = await objectivesRepo.create({ subjectId: subject.id, topicId: first.id, text: "Explain needs", order: 1 });
    await expect(masteryEvidenceRepo.create({
      topicId: second.id, objectiveId: objective.id, dimension: "understanding", level: 2,
      evidenceType: "self_explanation", occurredAt: "2026-12-24T08:00:00.000Z", notes: "",
    })).rejects.toThrow(/objective/i);
  });
});
