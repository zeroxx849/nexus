import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, ArrowDownToLine, Clipboard, FileJson, ShieldCheck, Sparkles, Upload } from "lucide-react";
import { DataState, EmptyState, PageHeader, Section } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { useLive } from "@/data/use-live";
import { readAllData, studySessionsRepo } from "@/data/repository";
import { useApp } from "@/features/shell/app-context";
import {
  buildContextPackage,
  buildExchangePrompt,
  CONTEXT_CATEGORIES,
  CONTEXT_CATEGORY_LABELS,
  parseContextPackage,
  parseIntelligenceResponse,
  type ContextCategory,
  type ContextPackage,
  type IntelligenceResponse,
} from "@/domain/intelligence-exchange";

export const Route = createFileRoute("/intelligence-exchange")({
  head: () => ({
    meta: [
      { title: "Intelligence Exchange · Nexus" },
      { name: "description", content: "Prepare and review private, user-controlled academic context exchanges." },
    ],
  }),
  component: IntelligenceExchangePage,
});

function IntelligenceExchangePage() {
  const local = useLive(readAllData, []);
  const { today } = useApp();
  const [subjectIds, setSubjectIds] = useState<string[]>([]);
  const [categories, setCategories] = useState<ContextCategory[]>([...CONTEXT_CATEGORIES]);
  const [includeFreeText, setIncludeFreeText] = useState(false);
  const [context, setContext] = useState<ContextPackage | null>(null);
  const [review, setReview] = useState<IntelligenceResponse | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [contextLoadError, setContextLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [selectedRecommendationIndices, setSelectedRecommendationIndices] = useState<number[]>([]);
  const [appliedRecommendationIndices, setAppliedRecommendationIndices] = useState<number[]>([]);
  const [planDate, setPlanDate] = useState(today);

  const invalidatePreview = () => {
    setContext(null);
    setReview(null);
    setImportError(null);
    setContextLoadError(null);
    setSelectedRecommendationIndices([]);
    setAppliedRecommendationIndices([]);
  };

  const toggleSubject = (id: string) => {
    setSubjectIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
    invalidatePreview();
  };

  const toggleCategory = (category: ContextCategory) => {
    setCategories((current) => current.includes(category)
      ? current.filter((item) => item !== category)
      : [...current, category]);
    invalidatePreview();
  };

  const prepareContext = () => {
    if (!local.data || subjectIds.length === 0) {
      toast.error("Select at least one subject before preparing a context package.");
      return;
    }
    try {
      const next = buildContextPackage(local.data, { subjectIds, categories, includeFreeText });
      setContext(next);
      setReview(null);
      setImportError(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not prepare the context package.");
    }
  };

  const downloadContext = () => {
    if (!context) return;
    const blob = new Blob([JSON.stringify(context, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `nexus-context-${context.packageId.slice(0, 8)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success("Context package prepared on this device.");
  };

  const copyPrompt = async () => {
    if (!context) return;
    try {
      await navigator.clipboard.writeText(buildExchangePrompt(context));
      toast.success("Exchange instructions copied. Attach the context JSON separately.");
    } catch {
      toast.error("Clipboard access is unavailable. You can still download the context package.");
    }
  };

  const loadPreviousContext = async (file?: File) => {
    setContextLoadError(null);
    if (!file) return;
    setBusy(true);
    try {
      const result = parseContextPackage(await file.text());
      if (!result.ok) {
        setContextLoadError(result.error);
        return;
      }
      setContext(result.context);
      setSubjectIds(result.context.scope.subjectIds);
      setCategories(result.context.scope.categories);
      setIncludeFreeText(result.context.scope.includesFreeText);
      setReview(null);
      setSelectedRecommendationIndices([]);
      setAppliedRecommendationIndices([]);
      setImportError(null);
      toast.success("Previous context package loaded locally.");
    } catch {
      setContextLoadError("The selected context package could not be read.");
    } finally {
      setBusy(false);
    }
  };

  const importResponse = async (file?: File) => {
    setReview(null);
    setImportError(null);
    if (!file || !context) return;
    setBusy(true);
    try {
      const result = parseIntelligenceResponse(await file.text(), context);
      if (!result.ok) {
        setImportError(result.error);
        return;
      }
      setReview(result.response);
      setSelectedRecommendationIndices([]);
      setAppliedRecommendationIndices([]);
    } catch {
      setImportError("The selected file could not be read.");
    } finally {
      setBusy(false);
    }
  };

  const approveRecommendations = async () => {
    if (!review || !context || !local.data || selectedRecommendationIndices.length === 0) return;
    const selected = selectedRecommendationIndices
      .map((index) => review.recommendations[index])
      .filter((item): item is IntelligenceResponse["recommendations"][number] => Boolean(item?.topicId));
    if (selected.length === 0) return;
    try {
      await studySessionsRepo.createMany(selected.map((item) => ({
        topicId: item.topicId!,
        plannedFor: planDate,
        minutes: item.suggestedMinutes,
        priority: item.priority,
        status: "planned" as const,
        notes: `User-approved external AI suggestion: ${item.title}\nRationale: ${item.rationale.slice(0, 1300)}\nContext package: ${context.packageId}`,
      })));
      toast.success(`${selected.length} approved suggestion(s) added to the Study Planner.`);
      setAppliedRecommendationIndices((current) => [...new Set([...current, ...selectedRecommendationIndices])]);
      setSelectedRecommendationIndices([]);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not add the approved suggestions.");
    }
  };

  const recordCount = context ? Object.values(context.counts).reduce((sum, count) => sum + count, 0) : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Intelligence Exchange"
        eyebrow="PHASE 04 · CONTROLLED AI WORKFLOW"
        description="Prepare a focused academic context file, use it with an AI tool of your choice, then bring the structured response back for review."
      />

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-2 text-sm font-semibold"><ShieldCheck className="size-4 text-primary" /> Local-first by design</div>
          <p className="mt-2 text-xs leading-5 text-muted-foreground">Nexus does not connect to an AI provider or send academic records. Export and sharing are manual actions you control.</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-2 text-sm font-semibold"><FileJson className="size-4 text-primary" /> Structured, not automatic</div>
          <p className="mt-2 text-xs leading-5 text-muted-foreground">Imported suggestions are validated and displayed for review. Nothing is applied unless you separately approve selected, topic-linked study suggestions.</p>
        </div>
      </div>

      <DataState loading={local.loading} error={local.error} />
      {local.data && (
        <>
          <Section title="01 · Prepare your context" description="Choose the academic scope. The syllabus structure needed to interpret the selected subjects is included automatically.">
            <div className="space-y-5">
              <div>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <h3 className="text-sm font-medium">Subjects</h3>
                  <span className="text-xs text-muted-foreground">{subjectIds.length} selected</span>
                </div>
                {local.data.subjects.length === 0 ? (
                  <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">Add a subject in My Syllabus before creating an exchange package.</p>
                ) : (
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {local.data.subjects.filter((subject) => !subject.archivedAt).map((subject) => (
                      <label key={subject.id} className="flex min-w-0 items-start gap-3 rounded-lg border border-border/80 p-3 text-sm hover:bg-muted/30">
                        <input type="checkbox" checked={subjectIds.includes(subject.id)} onChange={() => toggleSubject(subject.id)} className="mt-0.5 accent-primary" />
                        <span className="min-w-0"><span className="block font-medium">{subject.name}</span>{subject.code && <span className="text-xs text-muted-foreground">{subject.code}</span>}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h3 className="mb-2 text-sm font-medium">Include record categories</h3>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {CONTEXT_CATEGORIES.map((category) => (
                    <label key={category} className="flex items-center gap-3 rounded-lg border border-border/80 p-3 text-sm hover:bg-muted/30">
                      <input type="checkbox" checked={categories.includes(category)} onChange={() => toggleCategory(category)} className="accent-primary" />
                      {CONTEXT_CATEGORY_LABELS[category]}
                    </label>
                  ))}
                </div>
              </div>

              <label className="flex items-start gap-3 rounded-lg border border-amber-700/20 bg-amber-700/5 p-3 text-sm">
                <input type="checkbox" checked={includeFreeText} onChange={(event) => { setIncludeFreeText(event.target.checked); invalidatePreview(); }} className="mt-0.5 accent-primary" />
                <span><span className="font-medium">Include free-text notes and answers</span><span className="mt-1 block text-xs leading-5 text-muted-foreground">Off by default. Excludes free-form notes, descriptions, corrections, prompts, answers, locations, and URLs. Record names and syllabus text remain for context, so inspect the exact JSON before sharing.</span></span>
              </label>

              <div className="flex flex-wrap items-center gap-2">
                <Button onClick={prepareContext} disabled={subjectIds.length === 0}><Sparkles className="size-4" /> Prepare context preview</Button>
                <span className="text-xs text-muted-foreground">Nothing is shared when you prepare a preview.</span>
              </div>
            </div>
          </Section>

          {context && (
            <Section title="02 · Review and export" description="Check the exact package scope and record counts before choosing to share the file yourself.">
              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-lg bg-muted/35 p-3"><p className="text-2xl font-semibold tabular-nums">{recordCount}</p><p className="text-xs text-muted-foreground">Records included</p></div>
                  <div className="rounded-lg bg-muted/35 p-3"><p className="text-sm font-semibold">{context.scope.subjectIds.length} subject(s)</p><p className="text-xs text-muted-foreground">Selected scope</p></div>
                  <div className="rounded-lg bg-muted/35 p-3"><p className="text-sm font-semibold">{context.scope.includesFreeText ? "Included" : "Excluded"}</p><p className="text-xs text-muted-foreground">Free-text fields</p></div>
                </div>
                <div className="rounded-lg border border-border/80 p-3">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Package manifest</p>
                  <div className="space-y-1.5">
                    {Object.entries(context.counts).map(([table, count]) => (
                      <div key={table} className="flex justify-between gap-3 text-xs"><span className="text-muted-foreground">{table}</span><span className="font-medium tabular-nums">{count}</span></div>
                    ))}
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">Subjects: {context.scope.subjectIds.map((id) => local.data?.subjects.find((subject) => subject.id === id)?.name ?? "Unknown subject").join(", ")}</p>\n                <p className="break-all text-[11px] text-muted-foreground">Package ID: {context.packageId}</p>\n                <details className="rounded-lg border border-border/80 p-3"><summary className="cursor-pointer text-xs font-medium">Inspect exact JSON contents</summary><pre className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap break-all rounded-md bg-muted/40 p-3 text-[10px] leading-5">{JSON.stringify(context, null, 2)}</pre></details>
                <div className="flex flex-wrap gap-2">
                  <Button onClick={downloadContext}><ArrowDownToLine className="size-4" /> Download context JSON</Button>
                  <Button variant="outline" onClick={() => void copyPrompt()}><Clipboard className="size-4" /> Copy AI instructions</Button>
                </div>
                <p className="text-xs leading-5 text-muted-foreground">To use an external AI tool, manually attach the downloaded JSON and paste the copied instructions. Nexus does not know which provider you choose and cannot verify how that provider handles data.</p>\n                <details className="rounded-lg border border-border/80 p-3"><summary className="cursor-pointer text-xs font-medium">View instructions if clipboard access is unavailable</summary><pre className="mt-3 max-h-72 overflow-auto whitespace-pre-wrap rounded-md bg-muted/40 p-3 text-[10px] leading-5">{buildExchangePrompt(context)}</pre></details>
              </div>
            </Section>
          )}

          {context && (
            <Section title="03 · Import an external response" description="Choose a JSON response created from this exact package. Nexus validates its structure and source references before displaying it.">
              <div className="space-y-3">
                <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-md border px-3 text-sm font-medium hover:bg-muted/40">
                  <Upload className="size-4" /> {busy ? "Validating response…" : "Choose response JSON"}
                  <input type="file" accept=".json,application/json" className="sr-only" disabled={busy} onChange={(event) => void importResponse(event.currentTarget.files?.item(0) ?? undefined)} />
                </label>
                {importError && <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{importError}</div>}
                {review && <div className="space-y-4 rounded-xl border border-border bg-muted/15 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div><p className="text-sm font-semibold">External analysis · Review only</p><p className="text-xs text-muted-foreground">{review.providerLabel || "Unspecified provider"} · {new Date(review.generatedAt).toLocaleString()}</p></div>
                    <Button variant="ghost" size="sm" onClick={() => { setReview(null); setSelectedRecommendationIndices([]); setAppliedRecommendationIndices([]); }}>Clear review</Button>
                  </div>
                  <p className="whitespace-pre-wrap text-sm leading-6">{review.summary}</p>
                  {review.insights.length > 0 && <div className="space-y-2"><h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Insights</h3>
                    {review.insights.map((insight, index) => <article key={index} className="rounded-lg border bg-card p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2"><h4 className="text-sm font-semibold">{insight.title}</h4><span className="text-[10px] uppercase tracking-wider text-muted-foreground">{insight.category} · {insight.confidence} confidence</span></div>
                      <p className="mt-2 whitespace-pre-wrap text-sm leading-6">{insight.detail}</p>
                      {insight.evidenceIds.length > 0 && <p className="mt-2 break-all text-[10px] text-muted-foreground">Evidence IDs: {insight.evidenceIds.join(", ")}</p>}
                      {insight.caveat && <p className="mt-2 text-xs text-muted-foreground">Limit: {insight.caveat}</p>}
                    </article>)}
                  </div>}
                  {review.recommendations.length > 0 && <div className="space-y-3"><h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Suggested actions · Approval required</h3>
                    {review.recommendations.map((item, index) => <article key={index} className="rounded-lg border bg-card p-3">
                      <div className="flex items-start gap-3">
                        {item.topicId && !appliedRecommendationIndices.includes(index) && <input aria-label={`Select ${item.title}`} type="checkbox" checked={selectedRecommendationIndices.includes(index)} onChange={(event) => setSelectedRecommendationIndices((current) => event.target.checked ? [...current, index] : current.filter((value) => value !== index))} className="mt-1 accent-primary" />}
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-2"><h4 className="text-sm font-semibold">{item.title}</h4><span className="text-xs text-muted-foreground">{item.suggestedMinutes} min · {item.priority} priority</span></div>
                          <p className="mt-2 text-sm leading-6">{item.rationale}</p>
                          {item.topicId && <p className="mt-2 text-xs text-muted-foreground">Topic: {local.data?.topics.find((topic) => topic.id === item.topicId)?.title ?? "Linked topic"}</p>}
                          {appliedRecommendationIndices.includes(index) && <p className="mt-2 text-xs font-medium text-primary">Added to Study Planner</p>}
                          {!item.topicId && <p className="mt-2 text-xs text-muted-foreground">No topic is linked. This suggestion can be reviewed, but cannot be added to the planner automatically.</p>}
                        </div>
                      </div>
                    </article>)}
                    {selectedRecommendationIndices.length > 0 && <div className="flex flex-col gap-3 rounded-lg border border-primary/20 bg-primary/5 p-3 sm:flex-row sm:items-end sm:justify-between">
                      <label className="space-y-1 text-xs font-medium">Schedule approved sessions from
                        <input type="date" min={today} value={planDate} onChange={(event) => setPlanDate(event.target.value)} className="mt-1 block h-9 rounded-md border bg-background px-3 text-sm" />
                      </label>
                      <Button onClick={() => void approveRecommendations()} disabled={!planDate}>Approve selected · Add to Study Planner</Button>
                    </div>}
                    <p className="text-xs leading-5 text-muted-foreground">Approval creates planned study sessions for the selected topic-linked suggestions only. Importing or reviewing the response never writes to your academic records.</p>
                  </div>}
                  <div className="flex items-start gap-2 rounded-lg border border-amber-700/20 bg-amber-700/5 p-3 text-xs leading-5 text-muted-foreground"><AlertTriangle className="mt-0.5 size-4 shrink-0" /> External AI output may be inaccurate. Nexus has checked the format and references, not the truth of the analysis. Importing this response has not changed your academic records.</div>
                </div>}
              </div>
            </Section>
          )}

          {!context && <Section title="Resume a previous exchange" description="If Nexus was reloaded or closed while you were using an external AI tool, load the same context JSON file you shared. It is validated locally and not uploaded.">
            <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-md border px-3 text-sm font-medium hover:bg-muted/40">
              <FileJson className="size-4" /> {busy ? "Checking context package…" : "Load previous context JSON"}
              <input type="file" accept=".json,application/json" className="sr-only" disabled={busy} onChange={(event) => void loadPreviousContext(event.currentTarget.files?.item(0) ?? undefined)} />
            </label>
            {contextLoadError && <p role="alert" className="mt-3 text-sm text-destructive">{contextLoadError}</p>}
          </Section>}

          {!context && (
            <EmptyState
              icon={FileJson}
              title="No context package prepared"
              description="Select the subjects and record categories you want to include. Review the manifest before exporting anything."
            />
          )}
        </>
      )}
    </div>
  );
}
