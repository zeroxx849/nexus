import { describe, expect, it } from "vitest";
import { summarizeObjectiveMastery, summarizeTopicMastery } from "@/domain/mastery";
import type { MasteryEvidence } from "@/domain/schemas";

function evidence(
  id: string,
  dimension: MasteryEvidence["dimension"],
  level: number,
  occurredAt: string,
): MasteryEvidence {
  return {
    id, topicId: "topic-1", objectiveId: null, dimension, level,
    evidenceType: "practice_question", occurredAt,
    notes: "", createdAt: occurredAt, updatedAt: occurredAt,
  };
}

describe("topic mastery summaries", () => {
  it("keeps all four dimensions separate and requires repeated evidence for a signal", () => {
    const summary = summarizeTopicMastery("topic-1", [
      evidence("a", "understanding", 4, "2026-12-20T10:00:00.000Z"),
      evidence("b", "recall", 1, "2026-12-21T10:00:00.000Z"),
      evidence("c", "recall", 2, "2026-12-22T10:00:00.000Z"),
    ]);
    expect(summary.totalEvidence).toBe(3);
    expect(summary.dimensions.exposure.signal).toBe("insufficient");
    expect(summary.dimensions.understanding.signal).toBe("insufficient");
    expect(summary.dimensions.recall.signal).toBe("emerging");
    expect(summary.dimensions.recall.recentAverage).toBe(1.5);
    expect(summary.weakestDimensions).toEqual(["recall"]);
  });

  it("uses only the five most recent observations and ignores other topics", () => {
    const records = [
      evidence("a", "application", 0, "2026-12-01T10:00:00.000Z"),
      evidence("b", "application", 3, "2026-12-02T10:00:00.000Z"),
      evidence("c", "application", 3, "2026-12-03T10:00:00.000Z"),
      evidence("d", "application", 4, "2026-12-04T10:00:00.000Z"),
      evidence("e", "application", 4, "2026-12-05T10:00:00.000Z"),
      evidence("f", "application", 4, "2026-12-06T10:00:00.000Z"),
      { ...evidence("other", "application", 0, "2026-12-07T10:00:00.000Z"), topicId: "topic-2" },
    ];
    const summary = summarizeTopicMastery("topic-1", records);
    expect(summary.dimensions.application.evidenceCount).toBe(6);
    expect(summary.dimensions.application.recentAverage).toBe(3.6);
    expect(summary.dimensions.application.signal).toBe("strong");
    expect(summary.lastEvidenceAt).toBe("2026-12-06T10:00:00.000Z");
  });
});

describe("objective mastery summaries", () => {
  it("isolates evidence to the selected topic and objective", () => {
    const records = [
      { ...evidence("a", "recall", 1, "2026-12-20T10:00:00.000Z"), objectiveId: "objective-a" },
      { ...evidence("b", "recall", 3, "2026-12-21T10:00:00.000Z"), objectiveId: "objective-a" },
      { ...evidence("c", "recall", 4, "2026-12-22T10:00:00.000Z"), objectiveId: "objective-b" },
      { ...evidence("d", "recall", 4, "2026-12-23T10:00:00.000Z"), objectiveId: "objective-a", topicId: "topic-2" },
    ];
    const summary = summarizeObjectiveMastery("topic-1", "objective-a", records);
    expect(summary.objectiveId).toBe("objective-a");
    expect(summary.totalEvidence).toBe(2);
    expect(summary.dimensions.recall.latestLevel).toBe(3);
    expect(summary.dimensions.recall.recentAverage).toBe(2);
    expect(summary.dimensions.recall.signal).toBe("developing");
    expect(summary.dimensions.understanding.evidenceCount).toBe(0);
  });
});
