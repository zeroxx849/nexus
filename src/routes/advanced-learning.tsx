import { createFileRoute } from "@tanstack/react-router";
import { Brain, FileStack, Plus, RefreshCcw, Sparkles } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { DataState, EmptyState, PageHeader, Section } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { useLive } from "@/data/use-live";
import {
  masteryEvidenceRepo, objectivesRepo, paperQuestionsRepo, pastPapersRepo, retrievalPromptsRepo,
  subjectsRepo, topicsRepo,
} from "@/data/repository";
import type { PaperQuestion, PastPaper, RetrievalAttempt, RetrievalAttemptInput, RetrievalPrompt } from "@/domain/schemas";

export const Route = createFileRoute("/advanced-learning")({
  head: () => ({
    meta: [
      { title: "Advanced Learning · Nexus" },
      { name: "description", content: "Practice active recall and organise past-paper questions." },
    ],
  }),
  component: AdvancedLearningPage,
});

function AdvancedLearningPage() {
  const data = useLive(async () => {
    const [subjects, topics, objectives, prompts, papers, evidence] = await Promise.all([
      subjectsRepo.list(), topicsRepo.list(), objectivesRepo.list(),
      retrievalPromptsRepo.list(), pastPapersRepo.list(), masteryEvidenceRepo.list(),
    ]);
    const [attemptGroups, questionGroups] = await Promise.all([
      Promise.all(prompts.map((prompt) => retrievalPromptsRepo.attempts(prompt.id))),
      Promise.all(papers.map((paper) => paperQuestionsRepo.list(paper.id))),
    ]);
    return {
      subjects, topics, objectives, prompts, papers, evidence,
      attempts: attemptGroups.flat(),
      questions: questionGroups.flat(),
    };
  }, []);

  const activeSubjects = useMemo(() => (data.data?.subjects ?? []).filter((item) => !item.archivedAt), [data.data?.subjects]);
  const activeTopics = useMemo(() => (data.data?.topics ?? []).filter((item) => !item.archivedAt), [data.data?.topics]);
  const [promptTopicId, setPromptTopicId] = useState("");
  const [promptObjectiveId, setPromptObjectiveId] = useState("");
  const [promptTitle, setPromptTitle] = useState("");
  const [promptText, setPromptText] = useState("");
  const [referenceAnswer, setReferenceAnswer] = useState("");
  const [promptType, setPromptType] = useState<RetrievalPrompt["promptType"]>("free_recall");
  const [paperSubjectId, setPaperSubjectId] = useState("");
  const [paperTitle, setPaperTitle] = useState("");
  const [paperYear, setPaperYear] = useState(String(new Date().getFullYear()));
  const [paperKind, setPaperKind] = useState<PastPaper["examinationKind"]>("board");
  const [paperSession, setPaperSession] = useState("Annual");
  const [paperCode, setPaperCode] = useState("");
  const [paperUrl, setPaperUrl] = useState("");
  const [paperNotes, setPaperNotes] = useState("");
  const [selectedPaperId, setSelectedPaperId] = useState("");
  const [questionNumber, setQuestionNumber] = useState("");
  const [questionSub, setQuestionSub] = useState("");
  const [questionText, setQuestionText] = useState("");
  const [questionMarks, setQuestionMarks] = useState("");
  const [questionDifficulty, setQuestionDifficulty] = useState<PaperQuestion["difficulty"]>("unrated");
  const [questionType, setQuestionType] = useState<PaperQuestion["questionType"]>("short_answer");
  const [questionTopicIds, setQuestionTopicIds] = useState<string[]>([]);
  const [questionObjectiveIds, setQuestionObjectiveIds] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const promptObjectives = (data.data?.objectives ?? []).filter((item) => !item.archivedAt && item.topicId === promptTopicId);
  const questionObjectives = (data.data?.objectives ?? []).filter((item) => !item.archivedAt && questionTopicIds.includes(item.topicId));
  const selectedPaper = data.data?.papers.find((item) => item.id === selectedPaperId);
  const paperQuestions = (data.data?.questions ?? []).filter((item) => item.paperId === selectedPaperId);
  const subjectName = (id: string) => activeSubjects.find((item) => item.id === id)?.name ?? "Subject";
  const topicName = (id: string) => activeTopics.find((item) => item.id === id)?.title ?? "Topic";

  async function savePrompt(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!promptTopicId) return;
    setError(""); setNotice("");
    try {
      await retrievalPromptsRepo.create({
        topicId: promptTopicId, objectiveId: promptObjectiveId || null,
        title: promptTitle.trim(), prompt: promptText.trim(), referenceAnswer: referenceAnswer.trim(),
        promptType, intervalDays: 0, dueAt: new Date().toISOString(),
        lastAttemptAt: null, lastOutcome: null, status: "active",
      });
      setPromptTitle(""); setPromptText(""); setReferenceAnswer(""); setPromptObjectiveId("");
      setNotice("Retrieval prompt saved to your local study library.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save the prompt."); }
  }

  async function recordAttempt(prompt: RetrievalPrompt, input: RetrievalAttemptInput): Promise<boolean> {
    setError(""); setNotice("");
    try {
      await retrievalPromptsRepo.recordAttempt(input);
      setNotice("Attempt saved. The next review date has been updated.");
      return true;
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save this attempt."); return false; }
  }

  async function savePaper(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!paperSubjectId) return;
    setError(""); setNotice("");
    try {
      const paper = await pastPapersRepo.create({
        subjectId: paperSubjectId, title: paperTitle.trim(), examinationKind: paperKind,
        year: Number(paperYear), session: paperSession.trim(), paperCode: paperCode.trim(),
        sourceUrl: paperUrl.trim(), notes: paperNotes.trim(), archivedAt: null,
      });
      setSelectedPaperId(paper.id);
      setPaperTitle(""); setPaperCode(""); setPaperUrl(""); setPaperNotes("");
      setNotice("Past paper added to the local catalogue.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save this paper."); }
  }

  async function saveQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedPaperId) return;
    setError(""); setNotice("");
    try {
      await paperQuestionsRepo.create({
        paperId: selectedPaperId, questionNumber: questionNumber.trim(), subQuestion: questionSub.trim(),
        prompt: questionText.trim(), marks: questionMarks ? Number(questionMarks) : null,
        difficulty: questionDifficulty, questionType,
        topicIds: questionTopicIds,
        objectiveIds: questionObjectiveIds, notes: "",
      });
      setQuestionNumber(""); setQuestionSub(""); setQuestionText(""); setQuestionMarks("");
      setQuestionTopicIds([]); setQuestionObjectiveIds([]);
      setNotice("Question added and linked to the syllabus.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save this question."); }
  }

  return (
    <div className="space-y-7">
      <PageHeader eyebrow="PHASE 3 · ADVANCED LEARNING" title="Active learning" description="Turn syllabus topics into retrieval prompts and build a searchable, syllabus-linked past-paper library." actions={<span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/5 px-3 py-1.5 text-xs font-medium text-primary"><Sparkles className="size-3.5" /> Local-first workspace</span>} />
      <DataState loading={data.loading} error={data.error} />
      {notice && <p role="status" className="rounded-xl border border-border bg-card px-4 py-3 text-sm text-muted-foreground">{notice}</p>}
      {error && <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">{error}</p>}
      {data.data && (
        <>
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-border/80 bg-card p-4"><p className="text-xs text-muted-foreground">Retrieval prompts</p><p className="mt-1 text-2xl font-semibold tabular-nums">{data.data.prompts.length}</p></div>
            <div className="rounded-2xl border border-border/80 bg-card p-4"><p className="text-xs text-muted-foreground">Attempts recorded</p><p className="mt-1 text-2xl font-semibold tabular-nums">{data.data.attempts.length}</p></div>
            <div className="rounded-2xl border border-border/80 bg-card p-4"><p className="text-xs text-muted-foreground">Past papers · questions</p><p className="mt-1 text-2xl font-semibold tabular-nums">{data.data.papers.length} · {data.data.questions.length}</p></div>
            <div className="rounded-2xl border border-border/80 bg-card p-4"><p className="text-xs text-muted-foreground">Retrieval due</p><p className="mt-1 text-2xl font-semibold tabular-nums">{data.data.prompts.filter((item) => item.status === "active" && new Date(item.dueAt).getTime() <= Date.now()).length}</p></div>
          </div>

          <Section title="Learning evidence coverage" description="Objectives with fewer than two linked mastery observations are surfaced for more practice. This is an evidence-coverage signal, not a judgement of ability.">
            {(() => {
              const thin = data.data!.objectives.filter((objective) => !objective.archivedAt).map((objective) => ({
                objective, count: data.data!.evidence.filter((item) => item.objectiveId === objective.id).length,
              })).filter((item) => item.count < 2).sort((a, b) => a.count - b.count);
              return thin.length ? <div className="grid gap-2 sm:grid-cols-2">{thin.slice(0, 8).map(({ objective, count }) => <div key={objective.id} className="rounded-xl border border-border/80 bg-background p-3"><p className="text-xs font-medium">{objective.text}</p><p className="mt-1 text-[11px] text-muted-foreground">{topicName(objective.topicId)} · {count} evidence records</p></div>)}</div> : <p className="text-sm text-muted-foreground">Every active objective currently has at least two linked mastery observations.</p>;
            })()}
          </Section>

          <Section title="Retrieval practice" description="Write a question that forces recall before looking at notes. Reference answers are for checking after the attempt.">
            <form onSubmit={savePrompt} className="grid gap-3 md:grid-cols-2">
              <label className="grid gap-1.5 text-sm font-medium">Syllabus topic
                <select required value={promptTopicId} onChange={(event) => { setPromptTopicId(event.target.value); setPromptObjectiveId(""); }} className="h-10 rounded-md border border-input bg-background px-3 font-normal">
                  <option value="">Choose a topic</option>
                  {activeTopics.map((topic) => <option key={topic.id} value={topic.id}>{subjectName(topic.subjectId)} · {topic.title}</option>)}
                </select>
              </label>
              <label className="grid gap-1.5 text-sm font-medium">Learning objective <span className="font-normal text-muted-foreground">(optional)</span>
                <select value={promptObjectiveId} onChange={(event) => setPromptObjectiveId(event.target.value)} disabled={!promptTopicId || promptObjectives.length === 0} className="h-10 rounded-md border border-input bg-background px-3 font-normal disabled:opacity-50">
                  <option value="">Whole topic</option>
                  {promptObjectives.map((item) => <option key={item.id} value={item.id}>{item.text}</option>)}
                </select>
              </label>
              <label className="grid gap-1.5 text-sm font-medium">Prompt title
                <input required value={promptTitle} onChange={(event) => setPromptTitle(event.target.value)} placeholder="e.g. Explain the accounting equation" className="h-10 rounded-md border border-input bg-background px-3 font-normal" />
              </label>
              <label className="grid gap-1.5 text-sm font-medium">Prompt style
                <select value={promptType} onChange={(event) => setPromptType(event.target.value as RetrievalPrompt["promptType"])} className="h-10 rounded-md border border-input bg-background px-3 font-normal">
                  <option value="free_recall">Free recall</option><option value="explain">Explain</option><option value="compare">Compare</option><option value="apply">Apply</option><option value="worked_method">Worked method</option>
                </select>
              </label>
              <label className="grid gap-1.5 text-sm font-medium md:col-span-2">Question / cue
                <textarea required value={promptText} onChange={(event) => setPromptText(event.target.value)} rows={3} placeholder="Write a question that can be answered without looking at your notes." className="rounded-md border border-input bg-background p-3 text-sm font-normal" />
              </label>
              <label className="grid gap-1.5 text-sm font-medium md:col-span-2">Reference answer <span className="font-normal text-muted-foreground">(optional)</span>
                <textarea value={referenceAnswer} onChange={(event) => setReferenceAnswer(event.target.value)} rows={3} placeholder="Key points to compare after attempting the prompt." className="rounded-md border border-input bg-background p-3 text-sm font-normal" />
              </label>
              <div className="md:col-span-2"><Button type="submit" disabled={!activeTopics.length}><Plus className="mr-1.5 size-4" /> Create retrieval prompt</Button></div>
            </form>
            <div className="mt-6 space-y-3">
              {data.data.prompts.filter((item) => item.status === "active").map((prompt) => (
                <RetrievalPromptCard key={prompt.id} prompt={prompt} topicLabel={topicName(prompt.topicId)} attempts={data.data?.attempts.filter((item) => item.promptId === prompt.id) ?? []} onAttempt={(input) => recordAttempt(prompt, input)} />
              ))}
              {data.data.prompts.length === 0 && <EmptyState icon={Brain} title="No retrieval prompts yet" description="Create your first active-recall prompt after adding syllabus topics." />}
            </div>
          </Section>

          <Section title="Past-paper library" description="Catalogue papers, then capture individual questions and map them to syllabus topics and objectives.">
            <form onSubmit={savePaper} className="grid gap-3 md:grid-cols-3">
              <label className="grid gap-1.5 text-sm font-medium md:col-span-2">Paper title
                <input required value={paperTitle} onChange={(event) => setPaperTitle(event.target.value)} placeholder="e.g. Grade 12 Accountancy — Annual Examination" className="h-10 rounded-md border border-input bg-background px-3 font-normal" />
              </label>
              <label className="grid gap-1.5 text-sm font-medium">Subject
                <select required value={paperSubjectId} onChange={(event) => setPaperSubjectId(event.target.value)} className="h-10 rounded-md border border-input bg-background px-3 font-normal"><option value="">Choose subject</option>{activeSubjects.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
              </label>
              <label className="grid gap-1.5 text-sm font-medium">Year
                <input required type="number" min="1900" max="2200" value={paperYear} onChange={(event) => setPaperYear(event.target.value)} className="h-10 rounded-md border border-input bg-background px-3 font-normal" />
              </label>
              <label className="grid gap-1.5 text-sm font-medium">Examination
                <select value={paperKind} onChange={(event) => setPaperKind(event.target.value as PastPaper["examinationKind"])} className="h-10 rounded-md border border-input bg-background px-3 font-normal"><option value="board">Board</option><option value="pre_board">Pre-board</option><option value="terminal">Terminal</option><option value="unit_test">Unit test</option><option value="entrance">Entrance</option><option value="practical">Practical</option><option value="other">Other</option></select>
              </label>
              <label className="grid gap-1.5 text-sm font-medium">Session
                <input value={paperSession} onChange={(event) => setPaperSession(event.target.value)} className="h-10 rounded-md border border-input bg-background px-3 font-normal" />
              </label>
              <label className="grid gap-1.5 text-sm font-medium">Paper code
                <input value={paperCode} onChange={(event) => setPaperCode(event.target.value)} className="h-10 rounded-md border border-input bg-background px-3 font-normal" />
              </label>
              <label className="grid gap-1.5 text-sm font-medium md:col-span-2">Source link <span className="font-normal text-muted-foreground">(optional)</span>
                <input type="url" value={paperUrl} onChange={(event) => setPaperUrl(event.target.value)} placeholder="https://…" className="h-10 rounded-md border border-input bg-background px-3 font-normal" />
              </label>
              <label className="grid gap-1.5 text-sm font-medium md:col-span-3">Notes
                <textarea value={paperNotes} onChange={(event) => setPaperNotes(event.target.value)} rows={2} className="rounded-md border border-input bg-background p-3 text-sm font-normal" />
              </label>
              <div className="md:col-span-3"><Button type="submit" disabled={!activeSubjects.length}><Plus className="mr-1.5 size-4" /> Add past paper</Button></div>
            </form>
            <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
              <div className="space-y-2">
                {(data.data.papers.filter((paper) => !paper.archivedAt).sort((a, b) => b.year - a.year)).map((paper) => (
                  <button key={paper.id} type="button" onClick={() => setSelectedPaperId(paper.id)} className={`w-full rounded-xl border p-3 text-left transition-colors ${selectedPaperId === paper.id ? "border-primary/40 bg-primary/5" : "border-border/80 bg-background hover:bg-muted/40"}`}>
                    <span className="block text-sm font-semibold">{paper.title}</span>
                    <span className="mt-1 block text-xs text-muted-foreground">{subjectName(paper.subjectId)} · {paper.year} · {paper.session || "Session not set"}</span>
                    <span className="mt-1 block text-xs text-muted-foreground">{data.data?.questions.filter((item) => item.paperId === paper.id).length ?? 0} questions</span>
                  </button>
                ))}
                {data.data.papers.length === 0 && <EmptyState icon={FileStack} title="No papers catalogued" description="Add a paper record to start organising questions." />}
              </div>
              <div className="rounded-xl border border-border/80 bg-background p-4">
                {selectedPaper ? (
                  <>
                    <div className="mb-4"><p className="text-xs uppercase tracking-[0.12em] text-muted-foreground">{selectedPaper.year} · {subjectName(selectedPaper.subjectId)}</p><h3 className="mt-1 font-semibold">{selectedPaper.title}</h3>{selectedPaper.sourceUrl && <a href={selectedPaper.sourceUrl} target="_blank" rel="noreferrer" className="mt-1 inline-block text-xs text-primary underline underline-offset-4">Open source paper</a>}</div>
                    <form onSubmit={saveQuestion} className="grid gap-2 sm:grid-cols-2">
                      <label className="grid gap-1 text-xs font-medium">Question number<input required value={questionNumber} onChange={(event) => setQuestionNumber(event.target.value)} placeholder="Q1" className="h-9 rounded-md border bg-card px-2 text-sm font-normal" /></label>
                      <label className="grid gap-1 text-xs font-medium">Sub-question<input value={questionSub} onChange={(event) => setQuestionSub(event.target.value)} placeholder="a / ii" className="h-9 rounded-md border bg-card px-2 text-sm font-normal" /></label>
                      <label className="grid gap-1 text-xs font-medium">Marks<input type="number" min="0.01" step="0.5" value={questionMarks} onChange={(event) => setQuestionMarks(event.target.value)} className="h-9 rounded-md border bg-card px-2 text-sm font-normal" /></label>
                      <label className="grid gap-1 text-xs font-medium">Difficulty<select value={questionDifficulty} onChange={(event) => setQuestionDifficulty(event.target.value as PaperQuestion["difficulty"])} className="h-9 rounded-md border bg-card px-2 text-sm font-normal"><option value="unrated">Unrated</option><option value="introductory">Introductory</option><option value="standard">Standard</option><option value="challenging">Challenging</option></select></label>
                      <label className="grid gap-1 text-xs font-medium sm:col-span-2">Question type<select value={questionType} onChange={(event) => setQuestionType(event.target.value as PaperQuestion["questionType"])} className="h-9 rounded-md border bg-card px-2 text-sm font-normal"><option value="short_answer">Short answer</option><option value="long_answer">Long answer</option><option value="numerical">Numerical</option><option value="case_study">Case study</option><option value="multiple_choice">Multiple choice</option><option value="practical">Practical</option><option value="other">Other</option></select></label>
                      <label className="grid gap-1 text-xs font-medium sm:col-span-2">Question text<textarea required rows={3} value={questionText} onChange={(event) => setQuestionText(event.target.value)} className="rounded-md border bg-card p-2 text-sm font-normal" /></label>
                      <div className="grid gap-2 sm:col-span-2"><p className="text-xs font-medium">Map to topics <span className="font-normal text-muted-foreground">(select all that apply)</span></p><div className="grid gap-2 rounded-lg border border-border p-3 sm:grid-cols-2">{activeTopics.filter((topic) => topic.subjectId === selectedPaper.subjectId).map((topic) => <label key={topic.id} className="flex items-start gap-2 text-xs"><input type="checkbox" checked={questionTopicIds.includes(topic.id)} onChange={(event) => { setQuestionTopicIds((old) => event.target.checked ? [...old, topic.id] : old.filter((id) => id !== topic.id)); if (!event.target.checked) setQuestionObjectiveIds((old) => old.filter((id) => !questionObjectives.some((objective) => objective.id === id && objective.topicId === topic.id))); }} />{topic.title}</label>)}</div></div>
                      <div className="grid gap-2 sm:col-span-2"><p className="text-xs font-medium">Learning objectives <span className="font-normal text-muted-foreground">(optional, across selected topics)</span></p><div className="grid gap-2 rounded-lg border border-border p-3 sm:grid-cols-2">{questionObjectives.length ? questionObjectives.map((objective) => <label key={objective.id} className="flex items-start gap-2 text-xs"><input type="checkbox" checked={questionObjectiveIds.includes(objective.id)} onChange={(event) => setQuestionObjectiveIds((old) => event.target.checked ? [...old, objective.id] : old.filter((id) => id !== objective.id))} />{objective.text}</label>) : <p className="text-xs text-muted-foreground">Select one or more topics to show their objectives.</p>}</div></div>
                      <div className="sm:col-span-2"><Button type="submit" size="sm"><Plus className="mr-1 size-3.5" /> Add question</Button></div>
                    </form>
                    <div className="mt-5 space-y-3 border-t border-border pt-4">
                      <h4 className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">Question bank · {paperQuestions.length}</h4>
                      {paperQuestions.map((question) => <div key={question.id} className="border-b border-border/70 pb-3 last:border-0"><div className="flex items-start justify-between gap-2"><b className="text-sm">{question.questionNumber}{question.subQuestion ? `(${question.subQuestion})` : ""}</b><span className="text-xs text-muted-foreground">{question.marks === null ? "Marks not set" : `${question.marks} marks`} · {question.difficulty}</span></div><p className="mt-1 text-sm">{question.prompt}</p><p className="mt-1 text-xs text-muted-foreground">{question.topicIds.map(topicName).join(", ") || "Not mapped to syllabus"}</p></div>)}
                      {paperQuestions.length === 0 && <p className="text-sm text-muted-foreground">No questions added to this paper yet.</p>}
                    </div>
                  </>
                ) : <EmptyState icon={FileStack} title="Select a paper" description="Choose a paper on the left to add and review its questions." />}
              </div>
            </div>
          </Section>
        </>
      )}
    </div>
  );
}

function RetrievalPromptCard({ prompt, topicLabel, attempts, onAttempt }: {
  prompt: RetrievalPrompt;
  topicLabel: string;
  attempts: RetrievalAttempt[];
  onAttempt: (input: RetrievalAttemptInput) => Promise<boolean>;
}) {
  const [answer, setAnswer] = useState("");
  const [confidence, setConfidence] = useState("3");
  const [outcome, setOutcome] = useState<RetrievalAttemptInput["outcome"]>("good");
  const [expanded, setExpanded] = useState(false);
  return (
    <article className="rounded-xl border border-border/80 bg-background p-4">
      <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="text-xs text-muted-foreground">{topicLabel} · {prompt.promptType.replaceAll("_", " ")}</p><h3 className="mt-1 font-semibold">{prompt.title}</h3></div><span className="rounded-full border border-border px-2.5 py-1 text-[11px] text-muted-foreground">{prompt.lastAttemptAt ? `Next · ${new Date(prompt.dueAt).toLocaleDateString()}` : "New prompt"}</span></div>
      <p className="mt-3 whitespace-pre-wrap text-sm">{prompt.prompt}</p>
      <details className="mt-2 text-sm"><summary className="cursor-pointer text-xs font-medium text-primary">Show reference answer after checking</summary><p className="mt-2 whitespace-pre-wrap rounded-lg bg-muted/40 p-3 text-muted-foreground">{prompt.referenceAnswer || "No reference answer saved."}</p></details>
      <form onSubmit={async (event) => { event.preventDefault(); const saved = await onAttempt({ promptId: prompt.id, topicId: prompt.topicId, objectiveId: prompt.objectiveId, attemptedAt: new Date().toISOString(), answer: answer.trim(), confidence: Number(confidence), outcome, notes: "" }); if (saved) setAnswer(""); }}>
        <label className="mt-3 grid gap-1 text-xs font-medium">Your answer<textarea required value={answer} onChange={(event) => setAnswer(event.target.value)} rows={2} placeholder="Attempt from memory before checking the reference." className="rounded-md border bg-card p-2 text-sm font-normal" /></label>
        <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
          <label className="grid gap-1 text-xs font-medium">Confidence<select value={confidence} onChange={(event) => setConfidence(event.target.value)} className="h-9 rounded-md border bg-card px-2 text-sm font-normal"><option value="1">1 · Very low</option><option value="2">2 · Low</option><option value="3">3 · Moderate</option><option value="4">4 · High</option><option value="5">5 · Very high</option></select></label>
          <label className="grid gap-1 text-xs font-medium">How did it go?<select value={outcome} onChange={(event) => setOutcome(event.target.value as RetrievalAttemptInput["outcome"])} className="h-9 rounded-md border bg-card px-2 text-sm font-normal"><option value="again">Again · Not yet</option><option value="hard">Hard · With effort</option><option value="good">Good · Recalled well</option><option value="easy">Easy · Fluent</option></select></label>
          <div className="flex items-end"><Button size="sm" type="submit"><RefreshCcw className="mr-1 size-3.5" /> Record attempt</Button></div>
        </div>
      </form>
      {attempts.length > 0 && <div className="mt-3 border-t border-border pt-3"><button type="button" onClick={() => setExpanded(!expanded)} className="text-xs font-medium text-primary">{expanded ? "Hide" : "Show"} attempt history ({attempts.length})</button>{expanded && <div className="mt-2 space-y-2">{attempts.slice().sort((a, b) => b.attemptedAt.localeCompare(a.attemptedAt)).map((attempt) => <div key={attempt.id} className="flex flex-wrap justify-between gap-2 text-xs text-muted-foreground"><span>{new Date(attempt.attemptedAt).toLocaleString()} · {attempt.outcome} · confidence {attempt.confidence}/5</span><span>Next interval {attempt.intervalDays}d</span></div>)}</div>}</div>}
    </article>
  );
}
