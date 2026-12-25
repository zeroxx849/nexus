import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { NexusDatabase, setDbForTests } from "@/data/db";
import {
  chaptersRepo,
  levelsRepo,
  revisionRepo,
  revisionReviewsRepo,
  subjectsRepo,
  topicsRepo,
  yearsRepo,
} from "@/data/repository";

let db: NexusDatabase;
beforeEach(() => {
  db = new NexusDatabase(`nexus-revision-workflow-${crypto.randomUUID()}`);
  setDbForTests(db);
});
afterEach(async () => {
  setDbForTests(null);
  await db.delete();
});

async function makeTopic() {
  const level = await levelsRepo.create({ name: "Grade 12", description: "" });
  const year = await yearsRepo.create({ name: "2083", levelId: level.id, startDate: null, endDate: null, notes: "" });
  const subject = await subjectsRepo.create({ academicYearId: year.id, name: "Accountancy", code: "", description: "" });
  const chapter = await chaptersRepo.create({ subjectId: subject.id, title: "Journal", description: "", order: 1 });
  return topicsRepo.create({ subjectId: subject.id, chapterId: chapter.id, title: "Entries", notes: "", order: 1 });
}

describe("atomic revision review workflow", () => {
  it("stores the review event and next due date together", async () => {
    const topic = await makeTopic();
    const task = await revisionRepo.create({
      topicId: topic.id,
      objectiveId: null,
      dueAt: "2026-12-25T09:00:00.000Z",
      intervalDays: 1,
      status: "due",
      outcome: null,
      lastReviewedAt: null,
      notes: "",
    });
    const reviewedAt = "2026-12-25T10:00:00.000Z";

    await revisionRepo.recordReview(
      {
        revisionTaskId: task.id,
        topicId: topic.id,
        outcome: "good",
        intervalDays: 2,
        reviewedAt,
        notes: "Retrieved independently",
      },
      {
        ...task,
        dueAt: "2026-12-27T10:00:00.000Z",
        intervalDays: 2,
        status: "due",
        outcome: "good",
        lastReviewedAt: reviewedAt,
      },
    );

    const updated = await db.revisionTasks.get(task.id);
    const history = await revisionReviewsRepo.list();
    expect(updated?.dueAt).toBe("2026-12-27T10:00:00.000Z");
    expect(updated?.lastReviewedAt).toBe(reviewedAt);
    expect(history).toHaveLength(1);
    expect(history[0]?.revisionTaskId).toBe(task.id);
    expect(history[0]?.outcome).toBe("good");
  });

  it("rejects mismatched review outcomes and schedule data", async () => {
    const topic = await makeTopic();
    const task = await revisionRepo.create({
      topicId: topic.id, objectiveId: null, dueAt: "2026-12-25T09:00:00.000Z",
      intervalDays: 1, status: "due", outcome: null, lastReviewedAt: null, notes: "",
    });
    await expect(revisionRepo.recordReview(
      { revisionTaskId: task.id, topicId: topic.id, outcome: "good", intervalDays: 2, reviewedAt: "2026-12-25T10:00:00.000Z", notes: "" },
      { ...task, dueAt: "2026-12-27T10:00:00.000Z", intervalDays: 2, outcome: "hard", lastReviewedAt: "2026-12-25T10:00:00.000Z" },
    )).rejects.toThrow("same review");
    expect(await db.revisionReviews.count()).toBe(0);
    expect((await db.revisionTasks.get(task.id))?.dueAt).toBe(task.dueAt);
  });

  it("prevents deleting a revision task with permanent review history", async () => {
    const topic = await makeTopic();
    const task = await revisionRepo.create({
      topicId: topic.id, objectiveId: null, dueAt: "2026-12-25T09:00:00.000Z",
      intervalDays: 1, status: "due", outcome: null, lastReviewedAt: null, notes: "",
    });
    const reviewedAt = "2026-12-25T10:00:00.000Z";
    await revisionRepo.recordReview(
      { revisionTaskId: task.id, topicId: topic.id, outcome: "good", intervalDays: 2, reviewedAt, notes: "" },
      { ...task, dueAt: "2026-12-27T10:00:00.000Z", intervalDays: 2, status: "due", outcome: "good", lastReviewedAt: reviewedAt },
    );
    await expect(revisionRepo.remove(task.id)).rejects.toThrow(/review history/i);
    expect(await db.revisionTasks.get(task.id)).toBeDefined();
    expect(await revisionReviewsRepo.list()).toHaveLength(1);
  });

  it("rejects reviews for completed tasks", async () => {
    const topic = await makeTopic();
    const task = await revisionRepo.create({
      topicId: topic.id,
      objectiveId: null,
      dueAt: "2026-12-25T09:00:00.000Z",
      intervalDays: 1,
      status: "completed",
      outcome: "good",
      lastReviewedAt: "2026-12-25T10:00:00.000Z",
      notes: "",
    });
    await expect(
      revisionRepo.recordReview(
        {
          revisionTaskId: task.id,
          topicId: topic.id,
          outcome: "good",
          intervalDays: 2,
          reviewedAt: "2026-12-26T10:00:00.000Z",
          notes: "",
        },
        {
          ...task,
          dueAt: "2026-12-28T10:00:00.000Z",
          intervalDays: 2,
          status: "due",
          outcome: "good",
          lastReviewedAt: "2026-12-26T10:00:00.000Z",
        },
      ),
    ).rejects.toThrow("no longer available");
    expect(await revisionReviewsRepo.list()).toHaveLength(0);
  });

  it("rejects a review for a different topic without writing history", async () => {
    const topic = await makeTopic();
    const task = await revisionRepo.create({
      topicId: topic.id,
      objectiveId: null,
      dueAt: "2026-12-25T09:00:00.000Z",
      intervalDays: 1,
      status: "due",
      outcome: null,
      lastReviewedAt: null,
      notes: "",
    });
    await expect(
      revisionRepo.recordReview(
        {
          revisionTaskId: task.id,
          topicId: "00000000-0000-4000-8000-000000000000",
          outcome: "again",
          intervalDays: 1,
          reviewedAt: "2026-12-25T10:00:00.000Z",
          notes: "",
        },
        { ...task, dueAt: "2026-12-26T10:00:00.000Z" },
      ),
    ).rejects.toThrow();
    expect(await revisionReviewsRepo.list()).toHaveLength(0);
    expect((await db.revisionTasks.get(task.id))?.dueAt).toBe(task.dueAt);
  });
});
