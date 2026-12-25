import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { Activity, BookOpenCheck, CalendarClock, Clock3, History, Plus, Sparkles, Timer, Trash2 } from "lucide-react";
import { DataState, EmptyState, PageHeader, Section } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { useLive } from "@/data/use-live";
import {
  componentsRepo, examsRepo, examResultsRepo, focusSessionsRepo, masteryEvidenceRepo,
  mistakesRepo, revisionRepo, revisionReviewsRepo, retrievalPromptsRepo, studySessionsRepo,
  objectivesRepo, subjectsRepo, topicsRepo,
} from "@/data/repository";
import { buildAcademicTimeline, buildDailyBriefing, forecastSubjectReadiness } from "@/domain/phase3-insights";
import type { ExamResult } from "@/domain/schemas";

export const Route = createFileRoute("/academic-insights")({
  head: () => ({ meta: [{ title: "Exam & Progress · Nexus" }, { name: "description", content: "Record exam outcomes, track focus and review academic progress." }] }),
  component: AcademicInsightsPage,
});

type Tab = "results" | "focus" | "briefing" | "history" | "readiness";
const tabs: { id: Tab; label: string }[] = [
  { id: "results", label: "Exam results" }, { id: "focus", label: "Focus tracker" },
  { id: "briefing", label: "Daily briefing" }, { id: "history", label: "Academic history" },
  { id: "readiness", label: "Readiness" },
];

function localDateTime() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
function isoFromLocal(value: string) {
  return new Date(value).toISOString();
}
function localFromIso(value: string) {
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
function AcademicInsightsPage() {
  const data = useLive(async () => {
    const [examinations, components, results, subjects, topics, objectives, focusSessions, revisions, mistakes, studySessions, prompts, reviews, evidence] = await Promise.all([
      examsRepo.list(), componentsRepo.list(), examResultsRepo.list(), subjectsRepo.list(), topicsRepo.list(),
      objectivesRepo.list(), focusSessionsRepo.list(), revisionRepo.list(),
      mistakesRepo.list(), studySessionsRepo.list(), retrievalPromptsRepo.list(), revisionReviewsRepo.list(),
      masteryEvidenceRepo.list(),
    ]);
    const attemptGroups = await Promise.all(prompts.map((prompt) => retrievalPromptsRepo.attempts(prompt.id)));
    return { examinations, components, results, subjects, topics, objectives, focusSessions, revisions, mistakes, studySessions, prompts, reviews, evidence, attempts: attemptGroups.flat() };
  }, []);
  const [tab, setTab] = useState<Tab>("results");
  const [examId, setExamId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [componentId, setComponentId] = useState("");
  const [satAt, setSatAt] = useState(localDateTime());
  const [marks, setMarks] = useState("");
  const [maxMarks, setMaxMarks] = useState("");
  const [grade, setGrade] = useState("");
  const [mappedTopics, setMappedTopics] = useState<string[]>([]);
  const [mappedObjectives, setMappedObjectives] = useState<string[]>([]);
  const [resultNotes, setResultNotes] = useState("");
  const [editingResultId, setEditingResultId] = useState<string | null>(null);
  const [topicId, setTopicId] = useState("");
  const [plannedMinutes, setPlannedMinutes] = useState("25");
  const [focusNotes, setFocusNotes] = useState("");
  const [manualTopicId, setManualTopicId] = useState("");
  const [manualStart, setManualStart] = useState(localDateTime());
  const [manualEnd, setManualEnd] = useState(localDateTime());
  const [manualPlannedMinutes, setManualPlannedMinutes] = useState("25");
  const [manualActualMinutes, setManualActualMinutes] = useState("25");
  const [manualInterruptions, setManualInterruptions] = useState("0");
  const [manualNotes, setManualNotes] = useState("");
  const [interruptions, setInterruptions] = useState("0");
  const [now, setNow] = useState(Date.now());
  const [forecastSubjectId, setForecastSubjectId] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const activeSubjects = (data.data?.subjects ?? []).filter((item) => !item.archivedAt);
  const activeTopics = (data.data?.topics ?? []).filter((item) => !item.archivedAt);
  const selectedExam = data.data?.examinations.find((item) => item.id === examId);
  const examSubjects = activeSubjects.filter((subject) => selectedExam?.subjectIds.includes(subject.id));
  const availableComponents = (data.data?.components ?? []).filter((item) => item.examinationId === examId && (item.subjectId === null || item.subjectId === subjectId));
  const availableTopics = activeTopics.filter((topic) => topic.subjectId === subjectId);
  const availableObjectives = (data.data?.objectives ?? []).filter((objective) => !objective.archivedAt && mappedTopics.includes(objective.topicId));
  const activeFocus = data.data?.focusSessions.find((session) => session.status === "active");
  const briefing = useMemo(() => buildDailyBriefing({
    now: new Date(now), revisions: data.data?.revisions ?? [], prompts: data.data?.prompts ?? [],
    mistakes: data.data?.mistakes ?? [], examinations: data.data?.examinations ?? [], sessions: data.data?.studySessions ?? [],
  }), [now, data.data]);
  const timeline = useMemo(() => buildAcademicTimeline({
    examResults: data.data?.results ?? [], examinations: data.data?.examinations ?? [],
    focusSessions: data.data?.focusSessions ?? [], revisionReviews: data.data?.reviews ?? [],
    mistakes: data.data?.mistakes ?? [], studySessions: data.data?.studySessions ?? [],
    retrievalAttempts: data.data?.attempts ?? [], masteryEvidence: data.data?.evidence ?? [],
  }), [data.data]);
  const forecast = forecastSubjectReadiness(data.data?.results ?? [], forecastSubjectId, data.data?.components ?? []);
  const resultCount = data.data?.results.length ?? 0;
  const scoredResults = (data.data?.results ?? []).filter((item) => item.marksAwarded !== null && item.maxMarks !== null);

  function clearMessages() { setError(""); setNotice(""); }
  async function saveResult(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); clearMessages();
    if (!examId || !subjectId) { setError("Choose an examination and subject."); return; }
    try {
      const input = {
        examinationId: examId, subjectId, componentId: componentId || null, satAt: isoFromLocal(satAt),
        marksAwarded: marks === "" ? null : Number(marks), maxMarks: maxMarks === "" ? null : Number(maxMarks),
        grade: grade.trim(), topicIds: mappedTopics, objectiveIds: mappedObjectives, notes: resultNotes.trim(),
      };
      if (editingResultId) await examResultsRepo.update(editingResultId, input);
      else await examResultsRepo.create(input);
      setEditingResultId(null); setMarks(""); setMaxMarks(""); setGrade(""); setMappedTopics([]); setMappedObjectives([]); setResultNotes("");
      setNotice(editingResultId ? "Exam result updated." : "Exam result saved locally and added to your academic history.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save this result."); }
  }
  async function startFocus(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); clearMessages();
    try {
      await focusSessionsRepo.start({ topicId: topicId || null, plannedMinutes: Number(plannedMinutes), startedAt: new Date().toISOString(), notes: focusNotes.trim() });
      setNotice("Focus session started. Keep this page open or return later to finish the record.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not start the focus session."); }
  }
  async function saveManualFocus(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); clearMessages();
    try {
      await focusSessionsRepo.logManual({
        topicId: manualTopicId || null, plannedMinutes: Number(manualPlannedMinutes),
        startedAt: isoFromLocal(manualStart), endedAt: isoFromLocal(manualEnd),
        actualMinutes: Number(manualActualMinutes), interruptionCount: Number(manualInterruptions), notes: manualNotes.trim(),
      });
      setManualNotes(""); setNotice("Manual focus record saved to academic history.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save the manual focus record."); }
  }
  async function finishFocus(status: "completed" | "abandoned") {
    if (!activeFocus) return;
    clearMessages();
    try {
      await focusSessionsRepo.finish(activeFocus.id, new Date().toISOString(), Number(interruptions), focusNotes.trim() || activeFocus.notes, status);
      setFocusNotes(""); setInterruptions("0");
      setNotice(status === "completed" ? "Focus session recorded." : "Focus session closed and retained in your history.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not finish the focus session."); }
  }
  function editResult(result: ExamResult) {
    setEditingResultId(result.id);
    setExamId(result.examinationId); setSubjectId(result.subjectId); setComponentId(result.componentId ?? "");
    setSatAt(localFromIso(result.satAt)); setMarks(result.marksAwarded === null ? "" : String(result.marksAwarded));
    setMaxMarks(result.maxMarks === null ? "" : String(result.maxMarks)); setGrade(result.grade);
    setMappedTopics(result.topicIds); setMappedObjectives(result.objectiveIds); setResultNotes(result.notes);
    setTab("results"); clearMessages();
  }
  function cancelResultEdit() {
    setEditingResultId(null); setMarks(""); setMaxMarks(""); setGrade(""); setMappedTopics([]); setMappedObjectives([]); setResultNotes("");
  }
  const percent = (result: ExamResult) => result.marksAwarded === null || !result.maxMarks ? null : Math.round(result.marksAwarded / result.maxMarks * 100);
  const resultThreshold = (result: ExamResult): string => {
    const percentage = percent(result);
    if (percentage === null) return "Not scored";
    const component = result.componentId ? data.data?.components.find((item) => item.id === result.componentId) : null;
    const exam = data.data?.examinations.find((item) => item.id === result.examinationId);
    const threshold = result.componentId
      ? component?.passMarks !== null && component?.passMarks !== undefined && component.maxMarks > 0
        ? component.passMarks / component.maxMarks * 100
        : null
      : exam?.passPercentage ?? null;
    return threshold === null ? "No pass threshold configured" : percentage >= threshold ? "At/above pass threshold" : "Below pass threshold";
  };
  const examTitle = (id: string) => data.data?.examinations.find((exam) => exam.id === id)?.title ?? "Examination";
  const subjectTitle = (id: string) => data.data?.subjects.find((subject) => subject.id === id)?.name ?? "Subject";
  const topicTitle = (id: string) => activeTopics.find((topic) => topic.id === id)?.title ?? "Topic";
  const formatDuration = (minutes: number) => minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)}h ${minutes % 60}m`;

  return (
    <div className="space-y-7">
      <PageHeader eyebrow="PHASE 3 · ACADEMIC INTELLIGENCE" title="Exam & progress" description="Capture assessment evidence, protect focused study time and keep a traceable record of academic progress." actions={<span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/5 px-3 py-1.5 text-xs font-medium text-primary"><Sparkles className="size-3.5" /> Local-first</span>} />
      {error && <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">{error}</div>}
      {notice && <div role="status" className="rounded-xl border border-primary/20 bg-primary/5 px-4 py-3 text-sm text-foreground">{notice}</div>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Metric label="Results recorded" value={resultCount} />
        <Metric label="Scored records" value={scoredResults.length} />
        <Metric label="Focus sessions" value={data.data?.focusSessions.filter((item) => item.status !== "active").length ?? 0} />
        <Metric label="Briefing actions" value={briefing.length} />
      </div>
      <div className="flex flex-wrap gap-1 rounded-xl border border-border bg-muted/30 p-1">
        {tabs.map((item) => <button key={item.id} type="button" onClick={() => setTab(item.id)} aria-pressed={tab === item.id} className={`rounded-lg px-3 py-2 text-xs font-medium transition-colors ${tab === item.id ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>{item.label}</button>)}
      </div>

      {tab === "results" && (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(320px,0.9fr)]">
          <Section title="Record an exam result" description="Record one overall result per subject, or record each assessment component separately. Do not mix both for the same exam and subject.">
            {data.loading || data.error ? <DataState loading={data.loading} error={data.error} /> : (data.data?.examinations.length ?? 0) === 0 ? <EmptyState icon={CalendarClock} title="No examinations yet" description="Add an examination and its assessment components first. The result form will use those records." /> : (
              <form onSubmit={saveResult} className="grid gap-3 sm:grid-cols-2">
                <Field label="Examination"><select required value={examId} onChange={(event) => { setExamId(event.target.value); setSubjectId(""); setComponentId(""); setMaxMarks(""); }} className="control"><option value="">Choose examination</option>{(data.data?.examinations ?? []).map((exam) => <option key={exam.id} value={exam.id}>{exam.title}</option>)}</select></Field>
                <Field label="Subject"><select required value={subjectId} onChange={(event) => { setSubjectId(event.target.value); setComponentId(""); setMappedTopics([]); setMappedObjectives([]); }} disabled={!selectedExam} className="control"><option value="">Choose subject</option>{examSubjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.name}</option>)}</select></Field>
                <Field label="Assessment component"><select value={componentId} onChange={(event) => { const id = event.target.value; setComponentId(id); const component = availableComponents.find((item) => item.id === id); setMaxMarks(component ? String(component.maxMarks) : ""); }} disabled={!subjectId} className="control"><option value="">Overall subject result</option>{availableComponents.map((component) => <option key={component.id} value={component.id}>{component.name} · max {component.maxMarks}</option>)}</select></Field>
                <Field label="Date sat"><input required type="datetime-local" value={satAt} onChange={(event) => setSatAt(event.target.value)} className="control" /></Field>
                <Field label="Marks awarded"><input type="number" min="0" step="any" value={marks} onChange={(event) => setMarks(event.target.value)} placeholder="Optional" className="control" /></Field>
                <Field label="Full marks"><input type="number" min="0.01" step="any" value={maxMarks} onChange={(event) => setMaxMarks(event.target.value)} placeholder="Required with marks" className="control" /></Field>
                <Field label="Grade / remark"><input value={grade} onChange={(event) => setGrade(event.target.value)} placeholder="Optional, e.g. A" className="control" /></Field>
                <Field label="Notes"><input value={resultNotes} onChange={(event) => setResultNotes(event.target.value)} placeholder="Context, feedback or conditions" className="control" /></Field>
                <div className="sm:col-span-2 rounded-xl border border-border/80 bg-muted/20 p-3">
                  <p className="text-xs font-semibold">Syllabus coverage links</p>
                  <p className="mt-1 text-xs text-muted-foreground">Links show which topics were assessed. They do not allocate component marks across those topics.</p>
                  {subjectId ? <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <div className="space-y-2"><p className="text-[11px] font-medium text-muted-foreground">Topics</p>{availableTopics.map((topic) => <label key={topic.id} className="flex items-start gap-2 text-xs"><input type="checkbox" checked={mappedTopics.includes(topic.id)} onChange={(event) => { setMappedTopics((old) => event.target.checked ? [...old, topic.id] : old.filter((id) => id !== topic.id)); setMappedObjectives((old) => old.filter((id) => (data.data?.objectives ?? []).some((objective) => objective.id === id && (event.target.checked ? true : objective.topicId !== topic.id)))); }} />{topic.title}</label>)}</div>
                    <div className="space-y-2"><p className="text-[11px] font-medium text-muted-foreground">Learning objectives</p>{availableObjectives.length ? availableObjectives.map((objective) => <label key={objective.id} className="flex items-start gap-2 text-xs"><input type="checkbox" checked={mappedObjectives.includes(objective.id)} onChange={(event) => setMappedObjectives((old) => event.target.checked ? [...old, objective.id] : old.filter((id) => id !== objective.id))} />{objective.text}</label>) : <p className="text-xs text-muted-foreground">Select topics to show their objectives.</p>}</div>
                  </div> : <p className="mt-2 text-xs text-muted-foreground">Choose a subject to map syllabus coverage.</p>}
                </div>
                <div className="sm:col-span-2"><div className="flex flex-wrap gap-2"><Button type="submit" disabled={!examId || !subjectId}><Plus className="mr-1 size-4" /> {editingResultId ? "Update result" : "Save result"}</Button>{editingResultId && <Button type="button" variant="outline" onClick={cancelResultEdit}>Cancel edit</Button>}</div></div>
              </form>
            )}
          </Section>
          <Section title="Recorded results" description="Scores are shown only when both marks and full marks are present.">
            {(data.data?.results.length ?? 0) ? <div className="space-y-3">{data.data!.results.map((result) => <article key={result.id} className="rounded-xl border border-border/80 bg-background p-3">
              <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="text-xs text-muted-foreground">{subjectTitle(result.subjectId)} · {new Date(result.satAt).toLocaleDateString()}</p><h3 className="mt-1 text-sm font-semibold">{examTitle(result.examinationId)}</h3><p className="mt-1 text-xs text-muted-foreground">{result.componentId ? data.data?.components.find((item) => item.id === result.componentId)?.name ?? "Component" : "Overall subject result"}</p></div><div className="text-right"><p className="text-sm font-semibold tabular-nums">{result.marksAwarded === null ? "—" : `${result.marksAwarded}/${result.maxMarks}`}</p><p className="text-xs text-muted-foreground">{percent(result) === null ? result.grade || "Not scored" : `${percent(result)}%${result.grade ? ` · ${result.grade}` : ""}`}</p><p className="mt-1 text-[10px] text-muted-foreground">{resultThreshold(result)}</p></div></div>
              {result.topicIds.length > 0 && <p className="mt-2 text-xs text-muted-foreground">Coverage: {result.topicIds.map(topicTitle).join(", ")}</p>}
              <div className="mt-2 flex justify-end gap-3"><button type="button" onClick={() => editResult(result)} className="text-xs font-medium text-primary hover:underline">Edit</button><button type="button" onClick={async () => { if (!window.confirm("Delete this exam result?")) return; await examResultsRepo.remove(result.id); if (editingResultId === result.id) cancelResultEdit(); setNotice("Exam result deleted."); }} className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-destructive"><Trash2 className="size-3" /> Delete</button></div>
            </article>)}</div> : <EmptyState icon={BookOpenCheck} title="No results recorded" description="Results you add will appear here, with syllabus links and component breakdowns." />}
          </Section>
        </div>
      )}

      {tab === "focus" && (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
          <Section title="Focus tracker" description="Record a focused work interval on this device. The elapsed time is calculated from its saved start time.">
            {activeFocus ? <div className="space-y-4">
              <div className="rounded-2xl border border-primary/20 bg-primary/5 p-5 text-center"><p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">Current session</p><p className="mt-2 text-4xl font-semibold tabular-nums tracking-tight">{formatDuration(Math.floor((now - new Date(activeFocus.startedAt).getTime()) / 60000))}</p><p className="mt-2 text-sm">{activeFocus.topicId ? topicTitle(activeFocus.topicId) : "General study"}</p><p className="mt-1 text-xs text-muted-foreground">Planned · {activeFocus.plannedMinutes} minutes</p></div>
              <Field label="Interruptions"><input type="number" min="0" max="10000" value={interruptions} onChange={(event) => setInterruptions(event.target.value)} className="control" /></Field>
              <Field label="Session notes"><textarea rows={3} value={focusNotes} onChange={(event) => setFocusNotes(event.target.value)} placeholder="What did you work on? Any interruptions or observations?" className="control" /></Field>
              <div className="flex flex-wrap gap-2"><Button onClick={() => void finishFocus("completed")}>Finish session</Button><Button variant="outline" onClick={() => void finishFocus("abandoned")}>Close as incomplete</Button></div>
            </div> : <form onSubmit={startFocus} className="grid gap-3">
              <Field label="Topic (optional)"><select value={topicId} onChange={(event) => setTopicId(event.target.value)} className="control"><option value="">General study</option>{activeTopics.map((topic) => <option key={topic.id} value={topic.id}>{topic.title}</option>)}</select></Field>
              <Field label="Planned minutes"><input required type="number" min="1" max="600" value={plannedMinutes} onChange={(event) => setPlannedMinutes(event.target.value)} className="control" /></Field>
              <Field label="Intention"><textarea rows={3} value={focusNotes} onChange={(event) => setFocusNotes(event.target.value)} placeholder="What will this session accomplish?" className="control" /></Field>
              <Button type="submit"><Timer className="mr-1 size-4" /> Start focus session</Button>
            </form>}
          </Section>
          <Section title="Focus history" description="Completed and interrupted sessions remain in your local academic history.">
            {(data.data?.focusSessions.filter((session) => session.status !== "active").length ?? 0) ? <div className="space-y-2">{data.data!.focusSessions.filter((session) => session.status !== "active").map((session) => <div key={session.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 py-2 last:border-0"><div><p className="text-sm font-medium">{session.topicId ? topicTitle(session.topicId) : "General study"}</p><p className="text-xs text-muted-foreground">{new Date(session.startedAt).toLocaleString()} · {session.interruptionCount} interruptions</p></div><div className="text-right"><p className="text-sm font-semibold tabular-nums">{formatDuration(session.actualMinutes ?? 0)}</p><p className="text-xs text-muted-foreground">{session.status}</p></div></div>)}</div> : <EmptyState icon={Clock3} title="No focus history yet" description="Start a focus session to begin building your time-on-task record." />}
            <details className="mt-5 rounded-xl border border-border/80 bg-background p-3"><summary className="cursor-pointer text-sm font-medium">Log a past session manually</summary><p className="mt-1 text-xs text-muted-foreground">Use this if you studied without the timer or the app was closed. Enter actual focused minutes, not elapsed wall-clock time.</p><form onSubmit={saveManualFocus} className="mt-3 grid gap-3 sm:grid-cols-2">
              <Field label="Topic (optional)"><select value={manualTopicId} onChange={(event) => setManualTopicId(event.target.value)} className="control"><option value="">General study</option>{activeTopics.map((topic) => <option key={topic.id} value={topic.id}>{topic.title}</option>)}</select></Field>
              <Field label="Planned minutes"><input required type="number" min="1" max="600" value={manualPlannedMinutes} onChange={(event) => setManualPlannedMinutes(event.target.value)} className="control" /></Field>
              <Field label="Actual focused minutes"><input required type="number" min="1" max="600" value={manualActualMinutes} onChange={(event) => setManualActualMinutes(event.target.value)} className="control" /></Field>
              <Field label="Started at"><input required type="datetime-local" value={manualStart} onChange={(event) => setManualStart(event.target.value)} className="control" /></Field>
              <Field label="Ended at"><input required type="datetime-local" value={manualEnd} onChange={(event) => setManualEnd(event.target.value)} className="control" /></Field>
              <Field label="Interruptions"><input type="number" min="0" max="10000" value={manualInterruptions} onChange={(event) => setManualInterruptions(event.target.value)} className="control" /></Field>
              <Field label="Notes"><input value={manualNotes} onChange={(event) => setManualNotes(event.target.value)} className="control" /></Field>
              <div className="sm:col-span-2"><Button type="submit" size="sm">Save manual record</Button></div>
            </form></details>
          </Section>
        </div>
      )}

      {tab === "briefing" && <Section title="Today's academic briefing" description="A deterministic local summary of due work and near-term commitments. Each item includes the reason it was surfaced.">
        <div className="mb-4 flex items-center justify-between text-xs text-muted-foreground"><span>{new Date(now).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}</span><span>{briefing.length} actions</span></div>
        {briefing.length ? <div className="space-y-2">{briefing.map((item) => <article key={item.kind + item.id} className="flex gap-3 rounded-xl border border-border/80 bg-background p-3"><span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted/60"><Activity className="size-4 text-muted-foreground" /></span><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="text-sm font-semibold">{item.title}</h3><span className="rounded-full bg-muted px-2 py-0.5 text-[10px] uppercase tracking-wide text-muted-foreground">{item.kind}</span></div><p className="mt-1 text-xs leading-5 text-muted-foreground">{item.reason}</p><p className="mt-1 text-[11px] text-muted-foreground">{new Date(item.dueAt).toLocaleString()}</p><Link to={item.kind === "exam" ? "/examinations" : item.kind === "retrieval" ? "/advanced-learning" : "/study-system"} className="mt-2 inline-block text-xs font-medium text-primary hover:underline">Open source</Link></div></article>)}</div> : <EmptyState icon={Sparkles} title="Nothing urgent is queued" description="No revisions, retrieval prompts, follow-ups, planned sessions or exams within the briefing window are currently due." />}
      </Section>}

      {tab === "history" && <Section title="Academic timeline" description="A chronological view of saved academic evidence and milestones. Events are not inferred or invented.">
        {timeline.length ? <div className="relative space-y-0">{timeline.map((event, index) => <div key={event.kind + event.id} className="relative flex gap-3 pb-5 last:pb-0"><div className="flex w-3 shrink-0 flex-col items-center"><span className="mt-1.5 size-2.5 rounded-full border-2 border-primary bg-background" />{index < timeline.length - 1 && <span className="mt-1 w-px flex-1 bg-border" />}</div><div className="min-w-0 flex-1 border-b border-border/60 pb-4 last:border-0"><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-semibold">{event.title}</p><time className="text-[11px] text-muted-foreground">{new Date(event.occurredAt).toLocaleString()}</time></div><p className="mt-1 text-xs capitalize text-muted-foreground">{event.kind} · {event.detail}</p></div></div>)}</div> : <EmptyState icon={History} title="Your timeline is waiting" description="Recorded exam results, focus sessions, revisions, mistakes and learning evidence will appear here." />}
      </Section>}

      {tab === "readiness" && <Section title="Subject readiness" description="A cautious historical planning band, not a grade prediction. It requires three distinct, fully scored exam sittings.">
        <div className="max-w-sm"><Field label="Subject"><select value={forecastSubjectId} onChange={(event) => setForecastSubjectId(event.target.value)} className="control"><option value="">Choose subject</option>{activeSubjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.name}</option>)}</select></Field></div>
        {!forecastSubjectId ? <p className="mt-4 text-sm text-muted-foreground">Choose a subject to inspect available evidence.</p> : forecast.available ? <div className="mt-5 space-y-4">
          <div className="grid grid-cols-3 gap-3"><Metric label="Lower band" value={`${forecast.low}%`} /><Metric label="Historical midpoint" value={`${forecast.midpoint}%`} /><Metric label="Upper band" value={`${forecast.high}%`} /></div>
          <div className="rounded-xl border border-border bg-muted/20 p-4"><p className="text-sm font-semibold">Observed trend: {forecast.trend}</p><p className="mt-1 text-xs text-muted-foreground">{forecast.sampleCount} distinct scored examination sittings from {forecast.evidenceFrom ? new Date(forecast.evidenceFrom).toLocaleDateString() : "—"} to {forecast.evidenceTo ? new Date(forecast.evidenceTo).toLocaleDateString() : "—"}. The band uses the historical median and median absolute deviation with a five-point minimum margin. {forecast.reason}</p></div>
        </div> : <div className="mt-4 rounded-xl border border-dashed border-border p-4"><p className="text-sm font-semibold">Not enough evidence yet</p><p className="mt-1 text-xs leading-5 text-muted-foreground">{forecast.reason} Current qualifying sittings: {forecast.sampleCount}/3.</p></div>}
      </Section>}
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string | number }) {
  return <div className="rounded-xl border border-border/80 bg-card px-3 py-3"><p className="text-[10px] font-medium uppercase tracking-[0.13em] text-muted-foreground">{label}</p><p className="mt-1 text-xl font-semibold tabular-nums tracking-tight">{value}</p></div>;
}
function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="grid min-w-0 gap-1 text-xs font-medium">{label}{children}</label>;
}
