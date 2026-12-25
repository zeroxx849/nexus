import { createFileRoute } from "@tanstack/react-router";
import { Archive, ArchiveRestore, BookOpen, FileText, FolderPlus, Plus, Upload, Pencil, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { PageHeader, Section, EmptyState, DataState } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { ChapterForm, LevelForm, SubjectForm, TopicForm, YearForm } from "@/features/syllabus/forms";
import { ImportOutlineDialog } from "@/features/syllabus/import-outline";
import { useLive } from "@/data/use-live";
import { chaptersRepo, levelsRepo, nextOrder, subjectsRepo, topicsRepo, yearsRepo, objectivesRepo, prerequisitesRepo, resourcesRepo } from "@/data/repository";
import { TopicSheet } from "@/features/syllabus/topic-sheet";
import type { DataSet } from "@/domain/schemas";

export const Route = createFileRoute("/syllabus")({
  head: () => ({ meta: [{ title: "My Syllabus · Nexus" }, { name: "description", content: "Organise your academic years, subjects, chapters and topics." }] }),
  component: SyllabusPage,
});

function SyllabusPage() {
  const data = useLive(async () => {
    const [levels, years, subjects, chapters, topics, learningObjectives, prerequisiteLinks, resources] = await Promise.all([
      levelsRepo.list(), yearsRepo.list(), subjectsRepo.list(), chaptersRepo.list(), topicsRepo.list(), objectivesRepo.list(), prerequisitesRepo.list(), resourcesRepo.list(),
    ]);
    return { levels, years, subjects, chapters, topics, learningObjectives, prerequisiteLinks, resources };
  }, []);
  const [yearId, setYearId] = useState("");
  const [query,setQuery] = useState("");
  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(null);
  const [subjectId, setSubjectId] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [dialog, setDialog] = useState<"level" | "year" | "subject" | "chapter" | "topic" | "import" | null>(null);
  const [editing, setEditing] = useState<{ kind: "level" | "year" | "subject" | "chapter" | "topic"; id: string } | null>(null);

  const model = useMemo(() => {
    if (!data.data) return null;
    const active = <T extends { archivedAt: string | null }>(items: T[]) => items.filter((item) => showArchived || item.archivedAt === null);
    const levels = active(data.data.levels);
    const years = active(data.data.years);
    const subjects = active(data.data.subjects);
    const chapters = active(data.data.chapters).sort((a,b) => a.order-b.order);
    const topics = active(data.data.topics).sort((a,b) => a.order-b.order);
    const chosenYear = years.find((y) => y.id === yearId) ?? years[0] ?? null;
    const term = query.trim().toLocaleLowerCase();
    const yearSubjects = subjects.filter((s) => s.academicYearId === chosenYear?.id && (!term || [s.name,s.code,s.description].join(" ").toLocaleLowerCase().includes(term) || chapters.filter(ch=>ch.subjectId===s.id).some(ch=>[ch.title,ch.description].join(" ").toLocaleLowerCase().includes(term) || topics.filter(t=>t.chapterId===ch.id).some(t=>[t.title,t.notes].join(" ").toLocaleLowerCase().includes(term)))));
    const chosenSubject = yearSubjects.find((s) => s.id === subjectId) ?? yearSubjects[0] ?? null;
    const subjectChapters = chapters.filter((c) => c.subjectId === chosenSubject?.id && (!term || [c.title,c.description].join(" ").toLocaleLowerCase().includes(term) || topics.some(t=>t.chapterId===c.id && [t.title,t.notes].join(" ").toLocaleLowerCase().includes(term))));
    return { levels, years, subjects, chapters, topics, chosenYear, yearSubjects, chosenSubject, subjectChapters, fullData: { academicLevels: data.data.levels, academicYears: data.data.years, subjects: data.data.subjects, chapters: data.data.chapters, topics: data.data.topics, learningObjectives: data.data.learningObjectives, prerequisiteLinks: data.data.prerequisiteLinks, resources: data.data.resources, examinations: [], assessmentComponents: [], masteryEvidence: [], revisionTasks: [], revisionReviews: [], mistakes: [], studySessions: [], retrievalPrompts: [], retrievalAttempts: [], pastPapers: [], paperQuestions: [], examResults: [], focusSessions: [] } satisfies DataSet };
  }, [data.data, yearId, subjectId, query, showArchived]);

  const archive = async (kind: "level" | "year" | "subject" | "chapter" | "topic", id: string, archived: boolean) => {
    const repos = { level: levelsRepo, year: yearsRepo, subject: subjectsRepo, chapter: chaptersRepo, topic: topicsRepo };
    try { await repos[kind].setArchived(id, archived); toast.success(archived ? "Moved to archived records." : "Record restored."); }
    catch (error) { toast.error(error instanceof Error ? error.message : "Could not update this record."); }
  };

  const close = () => { setDialog(null); setEditing(null); };
  const firstChapter = model?.subjectChapters[0];

  return (
    <div className="space-y-6">
      <PageHeader title="My Syllabus" eyebrow="ACADEMIC BRAIN" description="Build a structured map of your academic years, subjects, chapters and topics." actions={<><Button size="sm" variant="outline" onClick={() => setShowArchived((value) => !value)}>{showArchived ? "Hide archived" : "Show archived"}</Button><Button onClick={() => setDialog("level")}><Plus className="size-4" /> Add level</Button></>} />
      <DataState loading={data.loading} error={data.error} />
      <div className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"/><Input aria-label="Search syllabus" className="pl-9" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search levels, subjects, chapters and topics…"/></div>
      {model && (
        <>
          <div className="grid gap-3 md:grid-cols-2">
            <Section title="Academic levels" description="Your stages of study." actions={<Button size="sm" variant="outline" onClick={() => setDialog("level")}><Plus className="size-4" /> Add</Button>}>
              {model.levels.length ? <div className="space-y-2">{model.levels.map((level) => <div key={level.id} className="flex items-center justify-between gap-2 rounded-md border p-3"><div><p className="text-sm font-medium">{level.name}</p>{level.description && <p className="text-xs text-muted-foreground">{level.description}</p>}</div><div className="flex"><Button size="icon-sm" variant="ghost" onClick={() => {setEditing({kind:"level",id:level.id});setDialog("level");}} aria-label={`Edit ${level.name}`}><Pencil className="size-4"/></Button><Button size="icon-sm" variant="ghost" onClick={() => void archive("level", level.id, level.archivedAt === null)} aria-label={`${level.archivedAt === null ? "Archive" : "Restore"} ${level.name}`}>{level.archivedAt === null ? <Archive className="size-4" /> : <ArchiveRestore className="size-4" />}</Button></div></div>)}</div> : <p className="text-sm text-muted-foreground">No academic levels yet.</p>}
            </Section>
            <Section title="Academic years" description="Use the BS year in the name if that is how your school labels it." actions={<Button size="sm" variant="outline" onClick={() => setDialog("year")}><Plus className="size-4" /> Add</Button>}>
              {model.years.length ? <div className="space-y-2">{model.years.map((year) => <div key={year.id} className={`flex w-full items-center justify-between gap-2 rounded-md border p-3 ${model.chosenYear?.id===year.id ? "border-primary bg-primary/5" : "hover:bg-muted/50"}`}><button type="button" onClick={() => {setYearId(year.id);setSubjectId("");}} className="min-w-0 flex-1 text-left"><span className="block text-sm font-medium">{year.name}</span><span className="text-xs text-muted-foreground">{model.levels.find(l=>l.id===year.levelId)?.name ?? "No level"}</span></button><div className="flex shrink-0"><Button size="icon-sm" variant="ghost" onClick={()=>{setEditing({kind:"year",id:year.id});setDialog("year");}} aria-label={`Edit ${year.name}`}><Pencil className="size-4"/></Button><Button size="icon-sm" variant="ghost" onClick={()=>void archive("year",year.id,year.archivedAt===null)} aria-label={`${year.archivedAt===null?"Archive":"Restore"} ${year.name}`}>{year.archivedAt===null?<Archive className="size-4"/>:<ArchiveRestore className="size-4"/>}</Button></div></div>)}</div> : <p className="text-sm text-muted-foreground">Add an academic year to begin organising subjects.</p>}
            </Section>
          </div>

          {model.chosenYear ? (
            <Section title={`Subjects · ${model.chosenYear.name}`} description="Select a subject to manage its chapters and topics." actions={<Button size="sm" onClick={() => setDialog("subject")}><Plus className="size-4" /> Add subject</Button>}>
              {model.yearSubjects.length ? <div className="flex flex-wrap gap-2">{model.yearSubjects.map((subject) => <div key={subject.id} className="flex items-center gap-1"><Button size="sm" variant={model.chosenSubject?.id===subject.id ? "default" : "outline"} onClick={() => setSubjectId(subject.id)}>{subject.name}</Button><Button size="icon-sm" variant="ghost" onClick={()=>{setEditing({kind:"subject",id:subject.id});setDialog("subject");}} aria-label={`Edit ${subject.name}`}><Pencil className="size-4"/></Button><Button size="icon-sm" variant="ghost" onClick={()=>void archive("subject",subject.id,subject.archivedAt===null)} aria-label={`${subject.archivedAt===null?"Archive":"Restore"} ${subject.name}`}>{subject.archivedAt===null?<Archive className="size-4"/>:<ArchiveRestore className="size-4"/>}</Button></div>)}</div> : <EmptyState icon={BookOpen} title="No subjects in this year" description="Add a subject to start building its syllabus." action={<Button onClick={() => setDialog("subject")}><Plus className="size-4" /> Add subject</Button>} />}
            </Section>
          ) : (
            <EmptyState icon={BookOpen} title="Start with an academic year" description="Create an academic year before adding subjects." action={<Button onClick={() => setDialog("year")}><Plus className="size-4" /> Add academic year</Button>} />
          )}

          {model.chosenSubject && (
            <Section title={model.chosenSubject.name} description={model.chosenSubject.code || "Subject syllabus"} actions={<><Button size="sm" variant="outline" onClick={() => setDialog("import")}><Upload className="size-4" /> Import outline</Button><Button size="sm" onClick={() => setDialog("chapter")}><Plus className="size-4" /> Add chapter</Button></>}>
              {model.subjectChapters.length ? <div className="space-y-3">{model.subjectChapters.map((chapter) => {
                const chapterTopics=model.topics.filter(t=>t.chapterId===chapter.id);
                return <Card key={chapter.id}><CardContent className="p-4"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="font-semibold">{chapter.order}. {chapter.title}</p>{chapter.description && <p className="mt-1 text-sm text-muted-foreground">{chapter.description}</p>}</div><div className="flex shrink-0 gap-1"><Button size="sm" variant="ghost" onClick={() => {setEditing({kind:"chapter",id:chapter.id});setDialog("chapter");}}>Edit</Button><Button size="icon-sm" variant="ghost" onClick={() => void archive("chapter",chapter.id,chapter.archivedAt===null)} aria-label={`${chapter.archivedAt===null?"Archive":"Restore"} ${chapter.title}`}>{chapter.archivedAt===null?<Archive className="size-4" />:<ArchiveRestore className="size-4" />}</Button></div></div>
                  <div className="mt-3 space-y-2">{chapterTopics.map(topic=><div key={topic.id} className="flex items-start justify-between gap-2 rounded-md bg-muted/40 px-3 py-2"><div className="flex min-w-0 items-start gap-2"><FileText className="mt-0.5 size-4 shrink-0 text-muted-foreground"/><div><button type="button" className="text-left text-sm font-medium hover:text-primary" onClick={()=>setSelectedTopicId(topic.id)}>{topic.order}. {topic.title}</button>{topic.notes && <p className="mt-1 whitespace-pre-wrap text-xs text-muted-foreground">{topic.notes}</p>}</div></div><div className="flex shrink-0"><Button size="sm" variant="ghost" onClick={()=>{setEditing({kind:"topic",id:topic.id});setDialog("topic");}}>Edit</Button><Button size="icon-sm" variant="ghost" onClick={()=>void archive("topic",topic.id,topic.archivedAt===null)} aria-label={`${topic.archivedAt===null?"Archive":"Restore"} ${topic.title}`}>{topic.archivedAt===null?<Archive className="size-4"/>:<ArchiveRestore className="size-4"/>}</Button></div></div>)}</div>
                  <Button size="sm" variant="outline" className="mt-3" onClick={()=>setDialog("topic")}><Plus className="size-4"/> Add topic</Button>
                </CardContent></Card>;
              })}</div> : <EmptyState icon={FolderPlus} title="No chapters yet" description="Add a chapter or import a text outline. You can review every imported line before it is saved." action={<><Button onClick={()=>setDialog("chapter")}><Plus className="size-4"/> Add chapter</Button><Button variant="outline" onClick={()=>setDialog("import")}><Upload className="size-4"/> Import outline</Button></>}/>}
            </Section>
          )}
        </>
      )}

      {dialog==="level" && <LevelForm level={editing?.kind==="level" ? model?.levels.find(x=>x.id===editing.id) ?? null : null} onClose={close}/>}
      {dialog==="year" && <YearForm year={editing?.kind==="year" ? model?.years.find(x=>x.id===editing.id) ?? null : null} levels={model?.levels ?? []} onClose={close}/>}
      {dialog==="subject" && <SubjectForm subject={editing?.kind==="subject" ? model?.subjects.find(x=>x.id===editing.id) ?? null : null} years={model?.years ?? []} defaultYearId={model?.chosenYear?.id ?? null} onClose={close}/>}
      {dialog==="chapter" && model?.chosenSubject && <ChapterForm chapter={editing?.kind==="chapter" ? model.chapters.find(x=>x.id===editing.id) ?? null : null} subjectId={model.chosenSubject.id} nextPosition={nextOrder(model.subjectChapters)} onClose={close}/>}
      {dialog==="topic" && model?.chosenSubject && firstChapter && <TopicForm topic={editing?.kind==="topic" ? model.topics.find(x=>x.id===editing.id) ?? null : null} subjectId={model.chosenSubject.id} chapterId={firstChapter.id} chapters={model.subjectChapters} nextPosition={nextOrder(model.topics.filter(t=>t.chapterId===firstChapter.id))} onClose={close}/>}
      {dialog==="import" && model?.chosenSubject && <ImportOutlineDialog subjectId={model.chosenSubject.id} subjectName={model.chosenSubject.name} onClose={close}/>}
      {selectedTopicId && model && model.topics.find(t=>t.id===selectedTopicId) && <TopicSheet topic={model.topics.find(t=>t.id===selectedTopicId)!} data={model.fullData} onEdit={()=>{setEditing({kind:"topic",id:selectedTopicId});setSelectedTopicId(null);setDialog("topic");}} onArchiveToggle={()=>{const t=model.topics.find(x=>x.id===selectedTopicId);if(t) void topicsRepo.setArchived(t.id,t.archivedAt===null);setSelectedTopicId(null);}} onClose={()=>setSelectedTopicId(null)}/>}
    </div>
  );
}
