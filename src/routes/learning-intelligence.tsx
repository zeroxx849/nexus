import { createFileRoute } from "@tanstack/react-router";
import { Brain, Clock3, Plus, Sparkles } from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { DataState, EmptyState, PageHeader, Section } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { useLive } from "@/data/use-live";
import { masteryEvidenceRepo, objectivesRepo, subjectsRepo, topicsRepo } from "@/data/repository";
import { summarizeObjectiveMastery, summarizeTopicMastery, MASTERY_LEVEL_LABELS, MASTERY_LEVEL_DESCRIPTIONS } from "@/domain/mastery";
import { MASTERY_DIMENSIONS, MASTERY_DIMENSION_LABELS, MASTERY_EVIDENCE_TYPES } from "@/domain/schemas";
import type { MasteryDimension, MasteryEvidenceInput } from "@/domain/schemas";
import { useApp } from "@/features/shell/app-context";

export const Route = createFileRoute("/learning-intelligence")({
  head: () => ({
    meta: [
      { title: "Learning Intelligence · Nexus" },
      { name: "description", content: "Record learning evidence and understand topic mastery." },
    ],
  }),
  component: LearningIntelligencePage,
});

function LearningIntelligencePage() {
  const { formatDate } = useApp();
  const data = useLive(async () => {
    const [subjects, topics, objectives, evidence] = await Promise.all([
      subjectsRepo.list(), topicsRepo.list(), objectivesRepo.list(), masteryEvidenceRepo.list(),
    ]);
    return { subjects, topics, objectives, evidence };
  }, []);
  const activeTopics = useMemo(
    () => (data.data?.topics ?? []).filter((topic) => !topic.archivedAt).sort((a, b) => a.title.localeCompare(b.title)),
    [data.data?.topics],
  );
  const [topicId, setTopicId] = useState("");
  const [objectiveId, setObjectiveId] = useState("");
  const [dimension, setDimension] = useState<MasteryDimension>("understanding");
  const [level, setLevel] = useState("2");
  const [evidenceType, setEvidenceType] = useState<(typeof MASTERY_EVIDENCE_TYPES)[number]>("self_explanation");
  const [occurredAt, setOccurredAt] = useState("");
  useEffect(() => {
    const now = new Date();
    const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
    setOccurredAt(local.toISOString().slice(0, 16));
  }, []);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const selectedTopic = activeTopics.find((topic) => topic.id === topicId);
  const objectives = (data.data?.objectives ?? []).filter(
    (objective) => !objective.archivedAt && objective.topicId === topicId,
  );
  const subjectById = new Map((data.data?.subjects ?? []).map((subject) => [subject.id, subject]));
  const summaries = activeTopics.map((topic) => ({
    topic,
    subject: subjectById.get(topic.subjectId),
    summary: summarizeTopicMastery(topic.id, data.data?.evidence ?? []),
  }));
  const recentEvidence = (data.data?.evidence ?? []).slice(0, 12);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!topicId || !occurredAt) return;
    setSaving(true);
    setError(null);
    try {
      const input: MasteryEvidenceInput = {
        topicId,
        objectiveId: objectiveId || null,
        dimension,
        level: Number(level),
        evidenceType,
        occurredAt: new Date(occurredAt).toISOString(),
        notes: notes.trim(),
      };
      await masteryEvidenceRepo.create(input);
      setNotes("");
      setObjectiveId("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save this evidence.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="PHASE 2 · ACADEMIC INTELLIGENCE"
        title="Learning Intelligence"
        description="Build a reliable picture of learning through dated evidence—not guesses or arbitrary progress percentages."
        actions={<span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/5 px-3 py-1.5 text-xs font-medium text-primary"><Sparkles className="size-3.5" /> Evidence-based tracking</span>}
      />
      <DataState loading={data.loading} error={data.error} />
      {data.data && (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Active topics</p><p className="mt-1 text-2xl font-semibold tabular-nums">{activeTopics.length}</p></div>
            <div className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Evidence records</p><p className="mt-1 text-2xl font-semibold tabular-nums">{data.data.evidence.length}</p></div>
            <div className="rounded-lg border bg-card p-4"><p className="text-xs text-muted-foreground">Topics with evidence</p><p className="mt-1 text-2xl font-semibold tabular-nums">{summaries.filter((item) => item.summary.totalEvidence > 0).length}</p></div>
          </div>

          <Section title="Record learning evidence" description="Choose what you demonstrated, how you demonstrated it, and when. Every entry is preserved as a separate event.">
            {activeTopics.length === 0 ? (
              <EmptyState icon={Brain} title="Add syllabus topics first" description="Learning evidence is attached to a topic. Create subjects, chapters and topics in My Syllabus before recording progress." />
            ) : (
              <form onSubmit={submit} className="grid gap-4 md:grid-cols-2">
                <label className="grid gap-1.5 text-sm font-medium">Topic
                  <select required value={topicId} onChange={(event) => { setTopicId(event.target.value); setObjectiveId(""); }} className="h-10 rounded-md border border-input bg-background px-3 font-normal">
                    <option value="">Choose a topic</option>
                    {activeTopics.map((topic) => <option key={topic.id} value={topic.id}>{subjectById.get(topic.subjectId)?.name ?? "Subject"} · {topic.title}</option>)}
                  </select>
                </label>
                <label className="grid gap-1.5 text-sm font-medium">Learning objective <span className="font-normal text-muted-foreground">(optional)</span>
                  <select value={objectiveId} onChange={(event) => setObjectiveId(event.target.value)} disabled={!selectedTopic || objectives.length === 0} className="h-10 rounded-md border border-input bg-background px-3 font-normal disabled:opacity-50">
                    <option value="">Whole topic</option>
                    {objectives.map((objective) => <option key={objective.id} value={objective.id}>{objective.text}</option>)}
                  </select>
                </label>
                <label className="grid gap-1.5 text-sm font-medium">Learning dimension
                  <select value={dimension} onChange={(event) => setDimension(event.target.value as MasteryDimension)} className="h-10 rounded-md border border-input bg-background px-3 font-normal">
                    {MASTERY_DIMENSIONS.map((item) => <option key={item} value={item}>{MASTERY_DIMENSION_LABELS[item]}</option>)}
                  </select>
                </label>
                <label className="grid gap-1.5 text-sm font-medium">Evidence level
                  <select value={level} onChange={(event) => setLevel(event.target.value)} className="h-10 rounded-md border border-input bg-background px-3 font-normal">
                    {MASTERY_LEVEL_LABELS.map((label, index) => <option key={label} value={index}>{index} · {label}</option>)}
                  </select>
                  <span className="text-xs font-normal text-muted-foreground">{MASTERY_LEVEL_DESCRIPTIONS[Number(level)]}</span>
                </label>
                <label className="grid gap-1.5 text-sm font-medium">Evidence source
                  <select value={evidenceType} onChange={(event) => setEvidenceType(event.target.value as typeof evidenceType)} className="h-10 rounded-md border border-input bg-background px-3 font-normal">
                    {MASTERY_EVIDENCE_TYPES.map((item) => <option key={item} value={item}>{item.replaceAll("_", " ")}</option>)}
                  </select>
                </label>
                <label className="grid gap-1.5 text-sm font-medium">Date and time
                  <input required type="datetime-local" value={occurredAt} onChange={(event) => setOccurredAt(event.target.value)} className="h-10 rounded-md border border-input bg-background px-3 font-normal" />
                </label>
                <label className="grid gap-1.5 text-sm font-medium md:col-span-2">Notes <span className="font-normal text-muted-foreground">(optional: what did you do, and what did you find difficult?)</span>
                  <textarea rows={3} maxLength={5000} value={notes} onChange={(event) => setNotes(event.target.value)} className="rounded-md border border-input bg-background px-3 py-2 font-normal" placeholder="Describe the evidence briefly…" />
                </label>
                {error && <p role="alert" className="text-sm text-destructive md:col-span-2">{error}</p>}
                <div className="md:col-span-2"><Button type="submit" disabled={saving || !topicId}><Plus className="size-4" />{saving ? "Saving…" : "Save evidence"}</Button></div>
              </form>
            )}
          </Section>

          <Section title="Topic evidence overview" description="A dimension needs at least two observations before Nexus displays a developing-strength signal.">
            {summaries.length === 0 ? <EmptyState icon={Brain} title="No topics yet" description="Your topic-level learning overview will appear after you build your syllabus." /> : (
              <div className="space-y-3">
                {summaries.map(({ topic, subject, summary }) => (
                  <article key={topic.id} className="rounded-lg border border-border p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div><h3 className="font-medium">{topic.title}</h3><p className="text-xs text-muted-foreground">{subject?.name ?? "Unlinked subject"}</p></div>
                      <span className="text-xs text-muted-foreground">{summary.totalEvidence} record{summary.totalEvidence === 1 ? "" : "s"}</span>
                    </div>
                    <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                      {MASTERY_DIMENSIONS.map((key) => {
                        const item = summary.dimensions[key];
                        return <div key={key} className="rounded-md bg-muted/40 p-3">
                          <p className="text-xs text-muted-foreground">{item.label}</p>
                          <p className="mt-1 text-sm font-semibold">{item.latestLevel === null ? "Not assessed" : MASTERY_LEVEL_LABELS[item.latestLevel]}</p>
                          <p className="mt-1 text-[11px] text-muted-foreground">{item.evidenceCount} observation{item.evidenceCount === 1 ? "" : "s"} · {item.signal === "insufficient" ? "More evidence needed" : item.signal}</p>
                        </div>;
                      })}
                    </div>
                    {(data.data?.objectives ?? []).filter((objective) => !objective.archivedAt && objective.topicId === topic.id).length > 0 && (
                      <div className="mt-4 space-y-2">
                        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Objective-level evidence</p>
                        {(data.data?.objectives ?? []).filter((objective) => !objective.archivedAt && objective.topicId === topic.id).map((objective) => {
                          const objectiveSummary = summarizeObjectiveMastery(topic.id, objective.id, data.data?.evidence ?? []);
                          return <div key={objective.id} className="rounded-md border border-border/70 p-3">
                            <div className="flex flex-wrap justify-between gap-2"><p className="text-sm font-medium">{objective.text}</p><span className="text-xs text-muted-foreground">{objectiveSummary.totalEvidence} observations</span></div>
                            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                              {MASTERY_DIMENSIONS.map((key) => {
                                const dimension = objectiveSummary.dimensions[key];
                                return <div key={key} className="rounded-md bg-muted/40 p-2 text-xs">
                                  <p className="text-muted-foreground">{MASTERY_DIMENSION_LABELS[key]}</p>
                                  <p className="mt-1 font-medium">{dimension.latestLevel === null ? "Not assessed" : MASTERY_LEVEL_LABELS[dimension.latestLevel]}</p>
                                  <p className="mt-1 text-muted-foreground">{dimension.evidenceCount} observation{dimension.evidenceCount === 1 ? "" : "s"} · {dimension.signal === "insufficient" ? "More evidence needed" : dimension.signal}</p>
                                </div>;
                              })}
                            </div>
                            {objectiveSummary.weakestDimensions.length > 0 && <p className="mt-2 text-xs text-muted-foreground">Lowest recent evidence: {objectiveSummary.weakestDimensions.map((key) => MASTERY_DIMENSION_LABELS[key]).join(", ")}.</p>}
                          </div>;
                        })}
                      </div>
                    )}
                    {summary.weakestDimensions.length > 0 && <p className="mt-3 text-xs text-muted-foreground">Lowest recent evidence: {summary.weakestDimensions.map((key) => MASTERY_DIMENSION_LABELS[key]).join(", ")}. Based on the last five observations per dimension.</p>}
                  </article>
                ))}
              </div>
            )}
          </Section>

          <Section title="Recent evidence" description="Your latest recorded observations, newest first.">
            {recentEvidence.length === 0 ? <EmptyState icon={Clock3} title="No evidence recorded" description="Your learning history will appear here as you record observations." /> : (
              <div className="divide-y divide-border">
                {recentEvidence.map((item) => {
                  const topic = data.data?.topics.find((entry) => entry.id === item.topicId);
                  const objective = data.data?.objectives.find((entry) => entry.id === item.objectiveId);
                  return <div key={item.id} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0"><p className="text-sm font-medium">{topic?.title ?? "Archived topic"} · {MASTERY_DIMENSION_LABELS[item.dimension]}</p><p className="text-xs text-muted-foreground">{MASTERY_LEVEL_LABELS[item.level]} · {item.evidenceType.replaceAll("_", " ")}{objective ? ` · ${objective.text}` : ""}{item.notes ? ` · ${item.notes}` : ""}</p></div>
                    <p className="shrink-0 text-xs text-muted-foreground">{formatDate(item.occurredAt.slice(0, 10))}</p>
                  </div>;
                })}
              </div>
            )}
          </Section>
        </>
      )}
    </div>
  );
}
