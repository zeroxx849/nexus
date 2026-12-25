import type {
  AssessmentComponent, Examination, ExamResult, FocusSession, MasteryEvidence, MistakeRecord,
  RetrievalAttempt, RetrievalPrompt, RevisionReview, RevisionTask, StudySession,
} from "@/domain/schemas";

export interface BriefingItem {
  id: string;
  kind: "revision" | "retrieval" | "mistake" | "exam" | "study";
  title: string;
  reason: string;
  dueAt: string;
  priority: number;
}
export interface TimelineEvent {
  id: string;
  kind: "exam" | "focus" | "revision" | "mistake" | "study" | "retrieval" | "mastery";
  occurredAt: string;
  title: string;
  detail: string;
}
export interface ReadinessForecast {
  available: boolean;
  reason: string;
  sampleCount: number;
  evidenceFrom: string | null;
  evidenceTo: string | null;
  low: number | null;
  midpoint: number | null;
  high: number | null;
  trend: "improving" | "declining" | "steady" | "unknown";
}

function calendarDate(value: Date): string {
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
}

export function buildDailyBriefing(input: {
  now: Date;
  revisions: RevisionTask[];
  prompts: RetrievalPrompt[];
  mistakes: MistakeRecord[];
  examinations: Examination[];
  sessions: StudySession[];
}): BriefingItem[] {
  const now = input.now;
  const today = calendarDate(now);
  const horizon = new Date(now.getTime() + 14 * 86400000);
  const items: BriefingItem[] = [];
  for (const task of input.revisions) {
    if (task.status === "due" && new Date(task.dueAt).getTime() <= now.getTime()) items.push({
      id: task.id, kind: "revision", title: "Revision due",
      reason: "A scheduled review is ready. Completing it updates the next review interval.",
      dueAt: task.dueAt, priority: 100,
    });
  }
  for (const prompt of input.prompts) {
    if (prompt.status === "active" && new Date(prompt.dueAt).getTime() <= now.getTime()) items.push({
      id: prompt.id, kind: "retrieval", title: prompt.title,
      reason: "Active recall is due; attempt it before opening the reference answer.",
      dueAt: prompt.dueAt, priority: 90,
    });
  }
  for (const mistake of input.mistakes) {
    if (mistake.status === "open" && mistake.followUpAt && new Date(mistake.followUpAt).getTime() <= now.getTime()) items.push({
      id: mistake.id, kind: "mistake", title: mistake.title,
      reason: "A follow-up is due for an unresolved mistake.",
      dueAt: mistake.followUpAt, priority: 85,
    });
  }
  for (const exam of input.examinations) {
    if (exam.startDate >= today && exam.startDate <= calendarDate(horizon)) items.push({
      id: exam.id, kind: "exam", title: exam.title,
      reason: `Upcoming ${exam.kind.replaceAll("_", " ")}; review the subject plan and remaining syllabus coverage.`,
      dueAt: `${exam.startDate}T00:00:00.000Z`, priority: 80,
    });
  }
  for (const session of input.sessions) {
    if (session.status === "planned" && session.plannedFor <= today) items.push({
      id: session.id, kind: "study", title: "Planned study session",
      reason: `A ${session.minutes}-minute session is scheduled for today or earlier.`,
      dueAt: `${session.plannedFor}T00:00:00.000Z`, priority: 70,
    });
  }
  return items.sort((a, b) => b.priority - a.priority || a.dueAt.localeCompare(b.dueAt));
}

export function buildAcademicTimeline(input: {
  examResults: ExamResult[];
  examinations: Examination[];
  focusSessions: FocusSession[];
  revisionReviews: RevisionReview[];
  mistakes: MistakeRecord[];
  studySessions: StudySession[];
  retrievalAttempts: RetrievalAttempt[];
  masteryEvidence: MasteryEvidence[];
}): TimelineEvent[] {
  const exams = new Map(input.examinations.map((exam) => [exam.id, exam]));
  const events: TimelineEvent[] = [];
  for (const result of input.examResults) {
    const exam = exams.get(result.examinationId);
    const score = result.marksAwarded === null ? "Score not entered" : `${result.marksAwarded}/${result.maxMarks}`;
    events.push({ id: result.id, kind: "exam", occurredAt: result.satAt, title: exam?.title ?? "Exam result", detail: `${score} · ${result.componentId ? "Component result" : "Subject result"}` });
  }
  for (const session of input.focusSessions) if (session.endedAt) events.push({
    id: session.id, kind: "focus", occurredAt: session.endedAt, title: "Focus session",
    detail: `${session.actualMinutes ?? 0} focused minutes · ${session.status}`,
  });
  for (const review of input.revisionReviews) events.push({
    id: review.id, kind: "revision", occurredAt: review.reviewedAt, title: "Revision completed",
    detail: `Self-rating: ${review.outcome} · next interval ${review.intervalDays} days`,
  });
  for (const mistake of input.mistakes) events.push({
    id: mistake.id, kind: "mistake", occurredAt: mistake.updatedAt, title: mistake.title,
    detail: `${mistake.cause.replaceAll("_", " ")} · ${mistake.status}`,
  });
  for (const session of input.studySessions) if (session.status !== "planned") events.push({
    id: session.id, kind: "study", occurredAt: session.updatedAt, title: "Planned study session",
    detail: `${session.minutes} minutes · ${session.status}`,
  });
  for (const attempt of input.retrievalAttempts) events.push({
    id: attempt.id, kind: "retrieval", occurredAt: attempt.attemptedAt, title: "Retrieval attempt",
    detail: `${attempt.outcome} · confidence ${attempt.confidence}/5`,
  });
  for (const evidence of input.masteryEvidence) events.push({
    id: evidence.id, kind: "mastery", occurredAt: evidence.occurredAt, title: "Learning evidence recorded",
    detail: `${evidence.dimension} · level ${evidence.level}/4 · ${evidence.evidenceType.replaceAll("_", " ")}`,
  });
  return events.sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
}

/**
 * A descriptive planning band, not a grade prediction. Requires three distinct,
 * fully-scored examination sittings for the subject and never extrapolates from
 * a single assessment component or an incomplete result set.
 */
export function forecastSubjectReadiness(results: ExamResult[], subjectId: string, components: AssessmentComponent[] = []): ReadinessForecast {
  const grouped = new Map<string, { marks: number; max: number; incomplete: boolean; date: string }>();
  for (const result of results.filter((row) => row.subjectId === subjectId)) {
    const group = grouped.get(result.examinationId) ?? { marks: 0, max: 0, incomplete: false, date: result.satAt };
    if (result.marksAwarded === null || result.maxMarks === null) group.incomplete = true;
    else { group.marks += result.marksAwarded; group.max += result.maxMarks; }
    if (result.satAt > group.date) group.date = result.satAt;
    grouped.set(result.examinationId, group);
  }
  const complete = [...grouped.entries()].filter(([examId, item]) => {
    if (item.incomplete || item.max <= 0) return false;
    const rows = results.filter((row) => row.examinationId === examId && row.subjectId === subjectId);
    if (rows.some((row) => row.componentId === null)) return rows.length === 1;
    const expected = components.filter((component) => component.examinationId === examId && (component.subjectId === null || component.subjectId === subjectId));
    return expected.length === 0 || expected.every((component) => rows.some((row) => row.componentId === component.id));
  }).map(([, item]) => item);
  const scored = complete.sort((a, b) => a.date.localeCompare(b.date)).map((item) => (item.marks / item.max) * 100);
  if (scored.length < 3) return {
    available: false, reason: "At least three fully scored examination sittings are needed. Component results from the same exam count as one sitting, and all configured components must be recorded before that sitting qualifies.",
    sampleCount: scored.length, evidenceFrom: null, evidenceTo: null, low: null, midpoint: null, high: null, trend: "unknown",
  };
  const center = median(scored);
  const spread = Math.max(5, median(scored.map((value) => Math.abs(value - center))));
  const midpoint = Math.round(center);
  const low = Math.max(0, Math.floor(center - spread - 5));
  const high = Math.min(100, Math.ceil(center + spread + 5));
  const split = Math.floor(scored.length / 2);
  const earlier = scored.slice(0, split).reduce((sum, value) => sum + value, 0) / split;
  const laterValues = scored.slice(split);
  const later = laterValues.reduce((sum, value) => sum + value, 0) / laterValues.length;
  const trend = later - earlier > 3 ? "improving" : earlier - later > 3 ? "declining" : "steady";
  return {
    available: true, reason: "Historical planning band from distinct scored sittings; it is not a prediction or guarantee.",
    sampleCount: scored.length, evidenceFrom: complete[0]?.date ?? null, evidenceTo: complete[complete.length - 1]?.date ?? null, low, midpoint, high, trend,
  };
}
