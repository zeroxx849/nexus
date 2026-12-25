import {
  MASTERY_DIMENSIONS,
  MASTERY_DIMENSION_LABELS,
  type MasteryEvidence,
} from "./schemas";

export const MASTERY_LEVEL_LABELS = [
  "Not demonstrated",
  "Beginning",
  "Developing",
  "Capable",
  "Confident",
] as const;

export const MASTERY_LEVEL_DESCRIPTIONS = [
  "I could not demonstrate this yet.",
  "I can start, but need substantial guidance.",
  "I can do parts of this, but still need some help.",
  "I can demonstrate this independently.",
  "I can demonstrate this reliably and explain my reasoning.",
] as const;

export type MasteryDimension = (typeof MASTERY_DIMENSIONS)[number];

export interface DimensionSummary {
  dimension: MasteryDimension;
  label: string;
  evidenceCount: number;
  latestLevel: number | null;
  recentAverage: number | null;
  latestAt: string | null;
  /** Requires at least two observations; a single self-rating is not treated as mastery. */
  signal: "insufficient" | "emerging" | "developing" | "strong";
}

export interface TopicMasterySummary {
  topicId: string;
  totalEvidence: number;
  dimensions: Record<MasteryDimension, DimensionSummary>;
  assessedDimensions: number;
  weakestDimensions: MasteryDimension[];
  lastEvidenceAt: string | null;
}

function summarizeDimension(
  dimension: MasteryDimension,
  evidence: MasteryEvidence[],
): DimensionSummary {
  const ordered = evidence
    .filter((item) => item.dimension === dimension)
    .sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));
  const recent = ordered.slice(-5);
  const latest = ordered.at(-1);
  const average =
    recent.length > 0
      ? recent.reduce((total, item) => total + item.level, 0) / recent.length
      : null;
  const signal: DimensionSummary["signal"] =
    ordered.length < 2
      ? "insufficient"
      : average !== null && average >= 3.5
        ? "strong"
        : average !== null && average >= 2
          ? "developing"
          : "emerging";
  return {
    dimension,
    label: MASTERY_DIMENSION_LABELS[dimension],
    evidenceCount: ordered.length,
    latestLevel: latest?.level ?? null,
    recentAverage: average === null ? null : Math.round(average * 100) / 100,
    latestAt: latest?.occurredAt ?? null,
    signal,
  };
}

/** Summarises only recorded evidence; never fabricates a mastery percentage. */
export function summarizeTopicMastery(
  topicId: string,
  allEvidence: MasteryEvidence[],
): TopicMasterySummary {
  const evidence = allEvidence.filter((item) => item.topicId === topicId);
  const dimensions = Object.fromEntries(
    MASTERY_DIMENSIONS.map((dimension) => [
      dimension,
      summarizeDimension(dimension, evidence),
    ]),
  ) as Record<MasteryDimension, DimensionSummary>;
  const assessed = MASTERY_DIMENSIONS.filter(
    (dimension) => dimensions[dimension].evidenceCount > 0,
  );
  const eligible = MASTERY_DIMENSIONS.filter(
    (dimension) => dimensions[dimension].evidenceCount >= 2,
  );
  const lowest = eligible.reduce<number | null>(
    (value, dimension) => {
      const average = dimensions[dimension].recentAverage;
      return average === null ? value : value === null ? average : Math.min(value, average);
    },
    null,
  );
  const weakestDimensions =
    lowest === null
      ? []
      : eligible.filter((dimension) => dimensions[dimension].recentAverage === lowest);
  return {
    topicId,
    totalEvidence: evidence.length,
    dimensions,
    assessedDimensions: assessed.length,
    weakestDimensions,
    lastEvidenceAt: evidence
      .map((item) => item.occurredAt)
      .sort()
      .at(-1) ?? null,
  };
}

/** Summarises evidence explicitly attached to one learning objective. */
export interface ObjectiveMasterySummary extends TopicMasterySummary {
  objectiveId: string;
}

export function summarizeObjectiveMastery(
  topicId: string,
  objectiveId: string,
  allEvidence: MasteryEvidence[],
): ObjectiveMasterySummary {
  const evidence = allEvidence.filter(
    (item) => item.topicId === topicId && item.objectiveId === objectiveId,
  );
  return {
    ...summarizeTopicMastery(topicId, evidence),
    objectiveId,
  };
}
