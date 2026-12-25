import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { NexusDatabase, setDbForTests } from "@/data/db";
import {
  chaptersRepo, componentsRepo, examsRepo, levelsRepo, objectivesRepo,
  prerequisitesRepo, resourcesRepo, saveOutline, subjectsRepo, topicsRepo, yearsRepo,
} from "@/data/repository";

let db: NexusDatabase;

beforeEach(() => {
  db = new NexusDatabase(`nexus-test-${crypto.randomUUID()}`);
  setDbForTests(db);
});

afterEach(async () => {
  setDbForTests(null);
  await db.delete();
});

describe("local academic repositories", () => {
  it("creates and updates a linked academic structure with validation", async () => {
    const level = await levelsRepo.create({ name: "Grade 12", description: "" });
    const year = await yearsRepo.create({ name: "2083", levelId: level.id, startDate: null, endDate: null, notes: "" });
    const subject = await subjectsRepo.create({ academicYearId: year.id, name: "Accountancy", code: "", description: "" });
    const chapter = await chaptersRepo.create({ subjectId: subject.id, title: "Accounting process", description: "", order: 1 });
    const topic = await topicsRepo.create({ subjectId: subject.id, chapterId: chapter.id, title: "Journal", notes: "", order: 1 });
    const objective = await objectivesRepo.create({ subjectId: subject.id, topicId: topic.id, text: "Record transactions", order: 1 });
    const resource = await resourcesRepo.create({ title: "Class notes", kind: "notes", url: "", location: "", notes: "", subjectId: subject.id, chapterId: chapter.id, topicId: topic.id });

    await topicsRepo.update(topic.id, { subjectId: subject.id, chapterId: chapter.id, title: "Journal entries", notes: "Debit and credit", order: 2 });
    expect((await topicsRepo.get(topic.id))?.title).toBe("Journal entries");
    expect((await objectivesRepo.get(objective.id))?.topicId).toBe(topic.id);
    expect((await resourcesRepo.get(resource.id))?.chapterId).toBe(chapter.id);
    await topicsRepo.setArchived(topic.id, true);
    expect((await topicsRepo.get(topic.id))?.archivedAt).not.toBeNull();
    await topicsRepo.setArchived(topic.id, false);
    expect((await topicsRepo.get(topic.id))?.archivedAt).toBeNull();
    await expect(subjectsRepo.create({ academicYearId: "not-a-uuid", name: "Invalid", code: "", description: "" })).rejects.toThrow();
  });

  it("rejects cross-subject syllabus links and assessment components", async () => {
    const level = await levelsRepo.create({ name: "Grade 12", description: "" });
    const year = await yearsRepo.create({ name: "2083", levelId: level.id, startDate: null, endDate: null, notes: "" });
    const otherYear = await yearsRepo.create({ name: "2082", levelId: level.id, startDate: null, endDate: null, notes: "" });
    const subject = await subjectsRepo.create({ academicYearId: year.id, name: "Accountancy", code: "", description: "" });
    const otherSubject = await subjectsRepo.create({ academicYearId: otherYear.id, name: "Economics", code: "", description: "" });
    const chapter = await chaptersRepo.create({ subjectId: subject.id, title: "Ledger", description: "", order: 1 });
    const otherChapter = await chaptersRepo.create({ subjectId: otherSubject.id, title: "Demand", description: "", order: 1 });
    const topic = await topicsRepo.create({ subjectId: subject.id, chapterId: chapter.id, title: "Posting", notes: "", order: 1 });

    await expect(topicsRepo.create({ subjectId: subject.id, chapterId: otherChapter.id, title: "Invalid", notes: "", order: 2 })).rejects.toThrow(/different subject/i);
    await expect(objectivesRepo.create({ subjectId: otherSubject.id, topicId: topic.id, text: "Invalid objective", order: 1 })).rejects.toThrow(/different subject/i);

    const exam = await examsRepo.create({
      title: "Terminal", kind: "terminal", academicYearId: year.id, subjectIds: [subject.id],
      startDate: "2026-12-24", endDate: null, startTime: null, location: "", resultScale: "marks",
      passPercentage: 40, preparationNotes: "",
    });
    await expect(componentsRepo.create({
      examinationId: exam.id, subjectId: otherSubject.id, name: "Wrong paper", maxMarks: 100,
      passMarks: 40, weightPercent: 100, order: 1,
    })).rejects.toThrow(/linked to this examination/i);
    await expect(examsRepo.create({
      title: "Wrong year", kind: "terminal", academicYearId: year.id, subjectIds: [otherSubject.id],
      startDate: "2026-12-24", endDate: null, startTime: null, location: "", resultScale: "marks",
      passPercentage: 40, preparationNotes: "",
    })).rejects.toThrow(/selected academic year/i);
  });

  it("prevents circular prerequisite links and supports resource removal through archive", async () => {
    const level = await levelsRepo.create({ name: "Grade 11", description: "" });
    const year = await yearsRepo.create({ name: "2082", levelId: level.id, startDate: null, endDate: null, notes: "" });
    const subject = await subjectsRepo.create({ academicYearId: year.id, name: "Economics", code: "", description: "" });
    const chapter = await chaptersRepo.create({ subjectId: subject.id, title: "Basics", description: "", order: 1 });
    const first = await topicsRepo.create({ subjectId: subject.id, chapterId: chapter.id, title: "Needs", notes: "", order: 1 });
    const second = await topicsRepo.create({ subjectId: subject.id, chapterId: chapter.id, title: "Wants", notes: "", order: 2 });
    await prerequisitesRepo.create({ topicId: first.id, requiresTopicId: second.id, note: "" });
    await expect(prerequisitesRepo.create({ topicId: second.id, requiresTopicId: first.id, note: "" })).rejects.toThrow(/circular/i);
    const resource = await resourcesRepo.create({ title: "Textbook", kind: "book", url: "", location: "Shelf", notes: "", subjectId: subject.id, chapterId: null, topicId: null });
    await resourcesRepo.setArchived(resource.id, true);
    expect((await resourcesRepo.get(resource.id))?.archivedAt).not.toBeNull();
  });

  it("saves a reviewed outline atomically and creates examinations with components", async () => {
    const level = await levelsRepo.create({ name: "Grade 12", description: "" });
    const year = await yearsRepo.create({ name: "2083", levelId: level.id, startDate: null, endDate: null, notes: "" });
    const subject = await subjectsRepo.create({ academicYearId: year.id, name: "Business Studies", code: "", description: "" });
    const saved = await saveOutline(subject.id, [
      { kind: "chapter", title: "Management" },
      { kind: "topic", title: "Planning" },
      { kind: "topic", title: "Organising" },
    ]);
    expect(saved).toEqual({ chapters: 1, topics: 2 });
    await expect(saveOutline("00000000-0000-4000-8000-000000000000", [
      { kind: "chapter", title: "Invalid target" },
    ])).rejects.toThrow(/active subject/i);

    const exam = await examsRepo.create({
      title: "First terminal", kind: "terminal", academicYearId: year.id, subjectIds: [subject.id],
      startDate: "2026-12-24", endDate: null, startTime: null, location: "", resultScale: "marks",
      passPercentage: 40, preparationNotes: "",
    });
    const component = await componentsRepo.create({
      examinationId: exam.id, subjectId: subject.id, name: "Written", maxMarks: 100,
      passMarks: 40, weightPercent: 100, order: 1,
    });
    expect((await componentsRepo.list()).map(item => item.id)).toContain(component.id);
    const updatedComponent = await componentsRepo.update(component.id, {
      examinationId: exam.id, subjectId: subject.id, name: "Written paper", maxMarks: 80,
      passMarks: 32, weightPercent: 80, order: 1,
    });
    expect(updatedComponent.name).toBe("Written paper");
    expect(updatedComponent.maxMarks).toBe(80);
    await examsRepo.remove(exam.id);
    expect(await examsRepo.get(exam.id)).toBeUndefined();
    expect(await componentsRepo.get(component.id)).toBeUndefined();
  });
});
