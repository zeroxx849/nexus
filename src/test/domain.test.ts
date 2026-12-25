import { describe, expect, it } from "vitest";
import { summarizeComponents, marksNeededToPass } from "@/domain/assessment";
import { MAX_BACKUP_BYTES, buildBackup, findRelationshipIssues, parseBackup, planRestore } from "@/domain/backup";
import { daysBetween, examCountdown, formatIsoDate, formatTimestamp, todayInZone, isValidTimeZone } from "@/domain/dates";
import { prerequisiteProblem } from "@/domain/prerequisites";
import { emptyDataSet, DEFAULT_SETTINGS, Settings } from "@/domain/schemas";
import { groupOutline, parseSyllabusText } from "@/domain/syllabus-parse";

describe("date and countdown domain", () => {
  it("calculates calendar-day differences without local DST drift", () => {
    expect(daysBetween("2026-12-24", "2026-12-25")).toBe(1);
    expect(daysBetween("2026-12-25", "2026-12-24")).toBe(-1);
  });

  it("uses the configured Nepal time zone for today", () => {
    expect(todayInZone("Asia/Kathmandu", new Date("2026-12-23T19:00:00.000Z"))).toBe("2026-12-24");
    expect(isValidTimeZone("Asia/Kathmandu")).toBe(true);
    expect(isValidTimeZone("Not/A_Timezone")).toBe(false);
  });

  it("defaults older settings to Western digits without invalidating the backup", () => {
    const older = {
      timeZone: "Asia/Kathmandu",
      dateFormat: "d MMM yyyy",
      calendar: "gregorian",
      theme: "light",
      dailyStudyCapacityMinutes: 120,
    };
    expect(Settings.parse(older).numberSystem).toBe("latn");
  });

  it("formats display dates and timestamps with optional Devanagari digits", () => {
    expect(formatIsoDate("2026-12-24", "yyyy-MM-dd", "deva")).toBe("२०२६-१२-२४");
    expect(formatIsoDate("2026-12-24", "yyyy-MM-dd", "latn")).toBe("2026-12-24");
    expect(formatTimestamp("2026-12-23T19:00:00.000Z", "Asia/Kathmandu", "deva")).toContain("२०२६");
  });

  it("classifies upcoming, today, ongoing and past exams", () => {
    expect(examCountdown("2026-12-25", null, "2026-12-24").status).toBe("upcoming");
    expect(examCountdown("2026-12-24", null, "2026-12-24").label).toBe("Today");
    expect(examCountdown("2026-12-23", "2026-12-25", "2026-12-24").status).toBe("ongoing");
    expect(examCountdown("2026-12-20", "2026-12-22", "2026-12-24").status).toBe("past");
  });
});

describe("assessment calculations", () => {
  it("summarizes marks, pass thresholds and weights", () => {
    const result = summarizeComponents([
      { maxMarks: 60, passMarks: 24, weightPercent: 60 },
      { maxMarks: 40, passMarks: 16, weightPercent: 40 },
    ]);
    expect(result.totalMaxMarks).toBe(100);
    expect(result.totalPassMarks).toBe(40);
    expect(result.weightTotal).toBe(100);
    expect(result.issues).toEqual([]);
  });

  it("reports incomplete or invalid weighting and calculates pass marks", () => {
    const result = summarizeComponents([
      { maxMarks: 50, passMarks: null, weightPercent: 30 },
      { maxMarks: 50, passMarks: 20, weightPercent: null },
    ]);
    expect(result.totalPassMarks).toBeNull();
    expect(result.issues).toHaveLength(1);
    expect(marksNeededToPass(80, 40)).toBe(32);
    expect(marksNeededToPass(80, null)).toBeNull();
  });
});

describe("prerequisite graph", () => {
  it("rejects self, duplicate and circular links", () => {
    expect(prerequisiteProblem([], "a", "a")).toContain("itself");
    expect(prerequisiteProblem([{ topicId: "a", requiresTopicId: "b" }], "a", "b")).toContain("already");
    expect(prerequisiteProblem([{ topicId: "b", requiresTopicId: "a" }], "a", "b")).toContain("circular");
    expect(prerequisiteProblem([{ topicId: "a", requiresTopicId: "b" }], "c", "d")).toBeNull();
  });
});

describe("syllabus outline parser", () => {
  it("classifies chapter and topic lines and groups them", () => {
    const parsed = parseSyllabusText("Chapter 1: Fundamentals\n1.1 Scalars\n1.2 Vectors\nChapter 2: Motion\n2.1 Speed");
    expect(parsed.map(item => item.kind)).toEqual(["chapter", "topic", "topic", "chapter", "topic"]);
    expect(groupOutline(parsed)).toEqual([
      { title: "Fundamentals", topics: ["Scalars", "Vectors"] },
      { title: "Motion", topics: ["Speed"] },
    ]);
  });

  it("handles Nepali chapter keywords and empty input", () => {
    expect(parseSyllabusText("एकाइ १: आधारभूत").length).toBe(1);
    expect(parseSyllabusText("  \n\n").length).toBe(0);
  });
});

describe("backup validation and restore planning", () => {
  it("round-trips an empty local-first backup", () => {
    const backup = buildBackup(emptyDataSet(), DEFAULT_SETTINGS, new Date("2026-12-24T00:00:00.000Z"));
    const parsed = parseBackup(JSON.stringify(backup));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.backup.invalid).toEqual([]);
      expect(parsed.backup.settings?.timeZone).toBe("Asia/Kathmandu");
      const plan = planRestore(emptyDataSet(), parsed.backup, "replace", "backup");
      expect(plan.danglingReferences).toEqual([]);
      expect(plan.totals.added).toBe(0);
    }
  });


  it("defaults the planner capacity when reading older settings", () => {
    const backup = buildBackup(emptyDataSet(), DEFAULT_SETTINGS, new Date("2026-12-24T00:00:00.000Z"));
    const legacy = JSON.parse(JSON.stringify(backup)) as { settings: Record<string, unknown> };
    delete legacy.settings["dailyStudyCapacityMinutes"];
    const parsed = parseBackup(JSON.stringify(legacy));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.backup.settings?.dailyStudyCapacityMinutes).toBe(120);
  });

  it("preserves daily planner capacity in backup settings", () => {
    const settings = { ...DEFAULT_SETTINGS, dailyStudyCapacityMinutes: 210 };
    const backup = buildBackup(emptyDataSet(), settings, new Date("2026-12-24T00:00:00.000Z"));
    const parsed = parseBackup(JSON.stringify(backup));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.backup.settings?.dailyStudyCapacityMinutes).toBe(210);
  });

  it("upgrades Phase 1 schema backups with an empty mastery evidence table", () => {
    const backup = buildBackup(emptyDataSet(), DEFAULT_SETTINGS, new Date("2026-12-24T00:00:00.000Z"));
    const legacy = JSON.parse(JSON.stringify(backup)) as { schemaVersion: number; data: Record<string, unknown> };
    legacy.schemaVersion = 1;
    delete legacy.data["masteryEvidence"];
    const parsed = parseBackup(JSON.stringify(legacy));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.backup.schemaVersion).toBe(1);
      expect(parsed.backup.data.masteryEvidence).toEqual([]);
      expect(parsed.backup.invalid).toEqual([]);
    }
  });


  it("upgrades Phase 2 schema backups with empty planner, revision and mistake tables", () => {
    const backup = buildBackup(emptyDataSet(), DEFAULT_SETTINGS, new Date("2026-12-24T00:00:00.000Z"));
    const legacy = JSON.parse(JSON.stringify(backup)) as { schemaVersion: number; data: Record<string, unknown> };
    legacy.schemaVersion = 2;
    delete legacy.data["revisionTasks"]; delete legacy.data["mistakes"]; delete legacy.data["studySessions"];
    const parsed = parseBackup(JSON.stringify(legacy));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.backup.data.revisionTasks).toEqual([]);
      expect(parsed.backup.data.mistakes).toEqual([]);
      expect(parsed.backup.data.studySessions).toEqual([]);
      expect(parsed.backup.invalid).toEqual([]);
    }
  });

  it("upgrades schema v3 backups with an empty revision history table", () => {
    const backup = buildBackup(emptyDataSet(), DEFAULT_SETTINGS, new Date("2026-12-24T00:00:00.000Z"));
    const legacy = JSON.parse(JSON.stringify(backup)) as { schemaVersion: number; data: Record<string, unknown> };
    legacy.schemaVersion = 3;
    delete legacy.data["revisionReviews"];
    const parsed = parseBackup(JSON.stringify(legacy));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.backup.data.revisionReviews).toEqual([]);
      expect(parsed.backup.invalid).toEqual([]);
    }
  });

  it("detects semantically mismatched academic relationships", () => {
    const data = emptyDataSet();
    data.subjects.push(
      { id: "subject-a", academicYearId: "year-a" } as (typeof data.subjects)[number],
      { id: "subject-b", academicYearId: "year-b" } as (typeof data.subjects)[number],
    );
    data.chapters.push(
      { id: "chapter-a", subjectId: "subject-a" } as (typeof data.chapters)[number],
      { id: "chapter-b", subjectId: "subject-b" } as (typeof data.chapters)[number],
    );
    data.topics.push(
      { id: "topic-a", subjectId: "subject-a", chapterId: "chapter-b" } as (typeof data.topics)[number],
    );
    data.learningObjectives.push(
      { id: "objective-a", subjectId: "subject-b", topicId: "topic-a" } as (typeof data.learningObjectives)[number],
    );
    data.topics.push(
      { id: "topic-b", subjectId: "subject-b", chapterId: "chapter-b" } as (typeof data.topics)[number],
    );
    data.masteryEvidence.push(
      { id: "evidence-a", topicId: "topic-b", objectiveId: "objective-a" } as (typeof data.masteryEvidence)[number],
    );

    const issues = findRelationshipIssues(data);
    expect(issues).toContain("A topic is linked to a chapter from a different subject.");
    expect(issues).toContain("A learning objective is linked to a different subject than its topic.");
    expect(issues).toContain("Mastery evidence is linked to an objective from a different topic.");
  });

  it("round-trips mixed Nepali and English text without changing Unicode content", () => {
    const data = emptyDataSet();
    data.academicLevels.push({
      id: "10000000-0000-4000-8000-000000000001",
      name: "व्यवस्थापन / Management",
      description: "लेखा — Accounting, वित्तीय विवरण (Financial Statements)",
      createdAt: "2026-12-24T00:00:00.000Z",
      updatedAt: "2026-12-24T00:00:00.000Z",
      archivedAt: null,
    });
    const backup = buildBackup(data, DEFAULT_SETTINGS, new Date("2026-12-24T00:00:00.000Z"));
    const parsed = parseBackup(JSON.stringify(backup));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.backup.data.academicLevels[0]?.description).toBe("लेखा — Accounting, वित्तीय विवरण (Financial Statements)");
    }
  });

  it("rejects a backup larger than the documented size limit before parsing", () => {
    const oversized = " ".repeat(MAX_BACKUP_BYTES + 1);
    expect(parseBackup(oversized)).toMatchObject({
      ok: false,
      error: expect.stringContaining("25 MB"),
    });
  });

  it("rejects inconsistent record-count manifests", () => {
    const backup = buildBackup(emptyDataSet(), DEFAULT_SETTINGS, new Date("2026-12-24T00:00:00.000Z"));
    const damaged = JSON.parse(JSON.stringify(backup)) as typeof backup;
    damaged.counts.topics = 1;
    expect(parseBackup(JSON.stringify(damaged))).toMatchObject({
      ok: false,
      error: expect.stringContaining("record count"),
    });
  });

  it("rejects invalid export timestamps", () => {
    const backup = buildBackup(emptyDataSet(), DEFAULT_SETTINGS, new Date("2026-12-24T00:00:00.000Z"));
    const damaged = { ...backup, exportedAt: "not-a-date" };
    expect(parseBackup(JSON.stringify(damaged)).ok).toBe(false);
  });

  it("rejects damaged JSON and non-Nexus files", () => {
    expect(parseBackup("{").ok).toBe(false);
    expect(parseBackup(JSON.stringify({ hello: "world" })).ok).toBe(false);
  });
});
