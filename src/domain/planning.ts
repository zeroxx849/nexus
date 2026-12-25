import type { MasteryEvidence, MistakeRecord, PrerequisiteLink, RevisionTask, StudySession, Topic } from "./schemas";
import { summarizeTopicMastery } from "./mastery";

export interface WeaknessFlag {
  topicId: string;
  reasons: string[];
  priority: number;
  confidence: "low" | "medium" | "high";
}

const CORE_DIMENSIONS = ["recall", "application", "understanding"] as const;
const DAY_MS = 86_400_000;

function localCalendarDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function calendarDaysBetween(start: string, end: string): number {
  const startUtc = Date.parse(`${start}T00:00:00.000Z`);
  const endUtc = Date.parse(`${end}T00:00:00.000Z`);
  return Math.round((endUtc - startUtc) / DAY_MS);
}

export function findWeaknesses(
  topics: Topic[],
  evidence: MasteryEvidence[],
  mistakes: MistakeRecord[],
  links: PrerequisiteLink[],
  now = new Date(),
): WeaknessFlag[] {
  const flags: WeaknessFlag[] = [];
  for (const topic of topics.filter((item) => !item.archivedAt)) {
    const summary = summarizeTopicMastery(topic.id, evidence);
    const reasons: string[] = [];
    let priority = 0;
    const weak = CORE_DIMENSIONS.filter(
      (dimension) =>
        summary.dimensions[dimension].evidenceCount >= 2 &&
        summary.dimensions[dimension].recentAverage !== null &&
        summary.dimensions[dimension].recentAverage < 2.5,
    );
    if (weak.length) {
      reasons.push(`Repeated low evidence in ${weak.join(", ")}`);
      priority += weak.length * 3;
    }

    const openMistakes = mistakes.filter(
      (mistake) => mistake.topicId === topic.id && mistake.status === "open",
    );
    if (openMistakes.length) {
      reasons.push(`${openMistakes.length} unresolved mistake(s)`);
      priority += Math.min(6, openMistakes.length * 2);
    }

    const lastEvidence = summary.lastEvidenceAt
      ? new Date(summary.lastEvidenceAt).getTime()
      : null;
    if (lastEvidence !== null && now.getTime() - lastEvidence > 14 * DAY_MS) {
      reasons.push("No recent evidence for over 14 days");
      priority += 2;
    }
    if (summary.totalEvidence === 0) {
      reasons.push("No mastery evidence recorded");
      priority += 1;
    } else if (summary.totalEvidence < 2) {
      reasons.push("Only one observation; more evidence is needed");
      priority += 1;
    }

    const weakPrerequisites = links
      .filter((link) => link.topicId === topic.id)
      .filter((link) => {
        const prerequisite = summarizeTopicMastery(link.requiresTopicId, evidence);
        return (
          prerequisite.totalEvidence === 0 ||
          CORE_DIMENSIONS.some(
            (dimension) =>
              prerequisite.dimensions[dimension].evidenceCount >= 2 &&
              prerequisite.dimensions[dimension].recentAverage !== null &&
              prerequisite.dimensions[dimension].recentAverage < 2.5,
          )
        );
      });
    if (weakPrerequisites.length) {
      reasons.push("A prerequisite may need attention first");
      priority += 2;
    }

    const keyEvidence = CORE_DIMENSIONS.reduce(
      (total, dimension) => total + summary.dimensions[dimension].evidenceCount,
      0,
    );
    const independentlyAssessed = CORE_DIMENSIONS.filter(
      (dimension) => summary.dimensions[dimension].evidenceCount >= 2,
    ).length;
    const confidence: WeaknessFlag["confidence"] =
      keyEvidence >= 6 && independentlyAssessed >= 2
        ? "high"
        : keyEvidence >= 2 && independentlyAssessed >= 1
          ? "medium"
          : "low";

    if (reasons.length) flags.push({ topicId: topic.id, reasons, priority, confidence });
  }
  return flags.sort((a, b) => b.priority - a.priority);
}

/** Transparent interval multiplier; this is not a full SM-2 or FSRS algorithm. */
export function nextRevisionInterval(
  outcome: "again" | "hard" | "good" | "easy",
  current: number,
): number {
  const bounded = (days: number) => Math.min(3650, Math.max(1, days));
  if (outcome === "again") return 1;
  if (outcome === "hard") return bounded(Math.round(Math.max(1, current) * 1.2));
  if (outcome === "good") return bounded(Math.max(2, Math.round(Math.max(1, current) * 2)));
  return bounded(Math.max(4, Math.round(Math.max(1, current) * 2.5)));
}

export function buildStudyPlan(
  topics: Topic[],
  flags: WeaknessFlag[],
  revisions: RevisionTask[],
  mistakes: MistakeRecord[],
  exams: { startDate: string; subjectIds: string[] }[],
  sessions: StudySession[],
  capacityMinutes: number,
  from = new Date(),
  todayOverride?: string,
): { topicId: string; minutes: number; reason: string; priority: number }[] {
  // The input is built from the app's configured calendar day. UTC conversion
  // here can shift that date in time zones far from UTC.
  const today = todayOverride ?? localCalendarDate(from);
  const used = sessions
    .filter((session) => session.plannedFor === today && session.status !== "skipped")
    .reduce((total, session) => total + session.minutes, 0);
  let remaining = Math.max(0, capacityMinutes - used);
  const alreadyPlanned = new Set(
    sessions
      .filter((session) => session.plannedFor === today && session.status === "planned")
      .map((session) => session.topicId),
  );
  const due = revisions.filter(
    (revision) => revision.status !== "completed" && Date.parse(revision.dueAt) <= from.getTime(),
  );
  const weaknessByTopic = new Map(flags.map((flag) => [flag.topicId, flag]));

  const candidates = topics
    .filter((topic) => !topic.archivedAt && !alreadyPlanned.has(topic.id))
    .map((topic) => {
      const weakness = weaknessByTopic.get(topic.id);
      const dueCount = due.filter((revision) => revision.topicId === topic.id).length;
      const openMistakes = mistakes.filter(
        (mistake) => mistake.topicId === topic.id && mistake.status === "open",
      );
      const followUpCount = openMistakes.filter(
        (mistake) => mistake.followUpAt !== null && Date.parse(mistake.followUpAt) <= from.getTime(),
      ).length;
      const nextExam = exams
        .filter((exam) => exam.startDate >= today && exam.subjectIds.includes(topic.subjectId))
        .sort((a, b) => a.startDate.localeCompare(b.startDate))[0];
      const daysToExam = nextExam ? calendarDaysBetween(today, nextExam.startDate) : null;
      const examUrgency =
        daysToExam === null ? 0 : daysToExam <= 7 ? 4 : daysToExam <= 14 ? 3 : daysToExam <= 30 ? 2 : 1;
      const priority =
        (weakness?.priority ?? 0) +
        dueCount * 2 +
        openMistakes.length * 2 +
        followUpCount * 2 +
        examUrgency;
      const reason = [
        weakness?.reasons[0],
        dueCount ? `${dueCount} revision(s) due` : null,
        openMistakes.length ? `${openMistakes.length} open mistake(s)` : null,
        followUpCount ? `${followUpCount} follow-up check(s) due` : null,
        nextExam ? `Exam in ${daysToExam} day(s)` : null,
      ]
        .filter(Boolean)
        .join(" · ");

      return {
        topic,
        priority,
        reason: reason || "Continue syllabus coverage",
      };
    })
    .sort((a, b) => b.priority - a.priority);

  const plan: { topicId: string; minutes: number; reason: string; priority: number }[] = [];
  for (const candidate of candidates) {
    if (remaining < 15) break;
    const minutes = Math.min(45, remaining);
    plan.push({
      topicId: candidate.topic.id,
      minutes,
      reason: candidate.reason,
      priority: candidate.priority,
    });
    remaining -= minutes;
  }
  return plan;
}
