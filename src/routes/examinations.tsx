import { createFileRoute } from "@tanstack/react-router";
import { CalendarDays, ClipboardList, Pencil, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { FormDialog, type Field, type SubmittedValues } from "@/components/app/form-dialog";
import { asNullableNumber, asNullableText, asText } from "@/components/app/form-values";
import { DataState, EmptyState, PageHeader, Section } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useApp } from "@/features/shell/app-context";
import { useLive } from "@/data/use-live";
import { componentsRepo, examsRepo, nextOrder, subjectsRepo, yearsRepo } from "@/data/repository";
import { EXAM_KINDS, EXAM_KIND_LABELS, RESULT_SCALES, RESULT_SCALE_LABELS, type AcademicYear, type AssessmentComponent, type Examination, type Subject } from "@/domain/schemas";

export const Route = createFileRoute("/examinations")({
  head: () => ({ meta: [{ title: "Examinations · Nexus" }, { name: "description", content: "Plan examinations and assessment components." }] }),
  component: ExaminationsPage,
});

function ExaminationsPage() {
  const { today, formatDate } = useApp();
  const data = useLive(async () => {
    const [exams, components, subjects, years] = await Promise.all([examsRepo.list(), componentsRepo.list(), subjectsRepo.list(), yearsRepo.list()]);
    return { exams, components, subjects, years };
  }, []);
  const [editingExam, setEditingExam] = useState<string | null>(null);
  const [componentExam, setComponentExam] = useState<string | null>(null);
  const [addingExam, setAddingExam] = useState(false);
  const [query,setQuery] = useState("");

  const model = useMemo(() => {
    if (!data.data) return null;
    const exams = [...data.data.exams].filter(exam=>[exam.title,exam.location,...exam.subjectIds.map(id=>data.data?.subjects.find(s=>s.id===id)?.name??"")].join(" ").toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())).sort((a,b) => a.startDate.localeCompare(b.startDate));
    return { ...data.data, exams };
  }, [data.data,query]);

  return (
    <div className="space-y-6">
      <PageHeader title="Examinations" eyebrow="ASSESSMENT PLANNER" description="Record exam dates, subjects and assessment structures. Dates are stored as Gregorian calendar dates." actions={<Button onClick={()=>setAddingExam(true)}><Plus className="size-4"/> Add examination</Button>}/>
      <DataState loading={data.loading} error={data.error}/>
      {model && (
        <Section title="Your examination schedule" description={`${model.exams.length} examination${model.exams.length===1?"":"s"} match your search.`}>
          <Input aria-label="Search examinations" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search exam, subject or location…"/>
          {model.exams.length ? <div className="space-y-3">{model.exams.map(exam=>{
            const components=model.components.filter(c=>c.examinationId===exam.id).sort((a,b)=>a.order-b.order);
            const subjects=model.subjects.filter(s=>exam.subjectIds.includes(s.id));
            const days=Math.round((new Date(exam.startDate+"T00:00:00Z").getTime()-new Date(today+"T00:00:00Z").getTime())/86400000);
            const inProgress=exam.startDate<today&&Boolean(exam.endDate&&exam.endDate>=today);
            return <div key={exam.id} className="rounded-lg border border-border p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h2 className="font-semibold">{exam.title}</h2><span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">{EXAM_KIND_LABELS[exam.kind]}</span></div><p className="mt-1 text-sm text-muted-foreground">{formatDate(exam.startDate)}{exam.startTime? ` · ${exam.startTime}`:""}{exam.endDate? ` – ${formatDate(exam.endDate)}`:""}</p><p className="mt-1 text-xs text-muted-foreground">{subjects.map(s=>s.name).join(", ") || "No subjects linked"}{exam.location? ` · ${exam.location}`:""}</p></div>
                <div className="flex shrink-0 gap-2"><div className="min-w-20 rounded-md bg-muted/60 px-3 py-2 text-center"><p className="text-lg font-semibold tabular-nums">{days<0?"—":days===0?"Today":days}</p><p className="text-[11px] text-muted-foreground">{inProgress?"In progress":days<0?"Past":days===0?"Exam day":"days left"}</p></div><Button size="sm" variant="outline" onClick={()=>setEditingExam(exam.id)}>Edit</Button><Button size="sm" onClick={()=>setComponentExam(exam.id)}>Components</Button><Button size="icon-sm" variant="ghost" aria-label={`Delete ${exam.title}`} onClick={()=>{if(window.confirm(`Permanently delete ${exam.title} and its assessment components?`)) void examsRepo.remove(exam.id);}}><Trash2 className="size-4"/></Button></div>
              </div>
              {components.length>0 && <div className="mt-3 border-t pt-3"><p className="mb-2 text-xs font-medium text-muted-foreground">ASSESSMENT COMPONENTS</p><div className="flex flex-wrap gap-2">{components.map(c=><span key={c.id} className="rounded-md border px-2.5 py-1.5 text-xs">{c.name} · {c.maxMarks} marks</span>)}</div></div>}
            </div>;
          })}</div> : <EmptyState icon={CalendarDays} title="No examinations added" description="Add an examination to start building your calendar and countdowns." action={<Button onClick={()=>setAddingExam(true)}><Plus className="size-4"/> Add examination</Button>}/>}
        </Section>
      )}
      {addingExam && model && <ExamForm exam={null} subjects={model.subjects.filter(s=>s.archivedAt===null)} years={model.years.filter(y=>y.archivedAt===null)} onClose={()=>setAddingExam(false)}/>}
      {editingExam && model && <ExamForm exam={model.exams.find(e=>e.id===editingExam) ?? null} subjects={model.subjects.filter(s=>s.archivedAt===null)} years={model.years.filter(y=>y.archivedAt===null)} onClose={()=>setEditingExam(null)}/>}
      {componentExam && model && <ComponentForm examinationId={componentExam} subjects={model.subjects.filter(s=>model.exams.find(e=>e.id===componentExam)?.subjectIds.includes(s.id))} existing={model.components.filter(c=>c.examinationId===componentExam)} onClose={()=>setComponentExam(null)}/>}
    </div>
  );
}

function ExamForm({exam,subjects,years,onClose}:{exam:Examination|null;subjects:Subject[];years:AcademicYear[];onClose:()=>void}) {
  const fields: Field[] = [
    {name:"title",label:"Examination name",type:"text",required:true},
    {name:"kind",label:"Type",type:"select",required:true,options:EXAM_KINDS.map(k=>({value:k,label:EXAM_KIND_LABELS[k]}))},
    {name:"academicYearId",label:"Academic year",type:"select",options:years.map(y=>({value:y.id,label:y.name})),noneLabel:"No academic year"},
    {name:"subjectIds",label:"Subjects",type:"checks",options:subjects.map(s=>({value:s.id,label:s.name})),emptyText:"Add subjects in My Syllabus first."},
    {name:"startDate",label:"Date",type:"date",required:true},
    {name:"endDate",label:"End date (optional)",type:"date"},
    {name:"startTime",label:"Start time",type:"time"},
    {name:"location",label:"Location",type:"text"},
    {name:"resultScale",label:"Result scale",type:"select",required:true,options:RESULT_SCALES.map(s=>({value:s,label:RESULT_SCALE_LABELS[s]}))},
    {name:"passPercentage",label:"Pass percentage (optional)",type:"number"},
    {name:"preparationNotes",label:"Preparation notes",type:"textarea"},
  ];
  return <FormDialog title={exam?"Edit examination":"Add examination"} description="Set the date and link the subjects covered by this examination." submitLabel={exam?"Save changes":"Add examination"} onClose={onClose} fields={fields} initial={{title:exam?.title??"",kind:exam?.kind??"unit_test",academicYearId:exam?.academicYearId??"",subjectIds:exam?.subjectIds??[],startDate:exam?.startDate??"",endDate:exam?.endDate??"",startTime:exam?.startTime??"",location:exam?.location??"",resultScale:exam?.resultScale??"marks",passPercentage:exam?.passPercentage==null?"":String(exam.passPercentage),preparationNotes:exam?.preparationNotes??""}} onSubmit={v=>{const input={title:asText(v["title"]),kind:asText(v["kind"]) as (typeof EXAM_KINDS)[number],academicYearId:asNullableText(v["academicYearId"]),subjectIds:Array.isArray(v["subjectIds"])?v["subjectIds"] as string[]:[],startDate:asText(v["startDate"]),endDate:asNullableText(v["endDate"]),startTime:asNullableText(v["startTime"]),location:asText(v["location"]),resultScale:asText(v["resultScale"]) as (typeof RESULT_SCALES)[number],passPercentage:asNullableNumber(v["passPercentage"]),preparationNotes:asText(v["preparationNotes"])};return exam?examsRepo.update(exam.id,input):examsRepo.create(input);}}/>;
}

function ComponentForm({examinationId,subjects,existing,onClose}:{examinationId:string;subjects:Subject[];existing:AssessmentComponent[];onClose:()=>void}) {
  const [editing,setEditing]=useState<AssessmentComponent|null>(null);
  const [showForm,setShowForm]=useState(false);
  const fields:Field[]=[
    {name:"name",label:"Component name",type:"text",required:true},
    {name:"subjectId",label:"Subject",type:"select",options:subjects.map(s=>({value:s.id,label:s.name})),noneLabel:"Overall assessment"},
    {name:"maxMarks",label:"Full marks",type:"number",required:true},
    {name:"passMarks",label:"Pass marks",type:"number"},
    {name:"weightPercent",label:"Weight (%)",type:"number"},
    {name:"order",label:"Display order",type:"number",required:true},
  ];
  const closeForm=()=>{setShowForm(false);setEditing(null);};
  const save=(v:SubmittedValues)=>{
    const input={
      examinationId,
      subjectId:asNullableText(v["subjectId"]),
      name:asText(v["name"]),
      maxMarks:asNullableNumber(v["maxMarks"])??0,
      passMarks:asNullableNumber(v["passMarks"]),
      weightPercent:asNullableNumber(v["weightPercent"]),
      order:asNullableNumber(v["order"])??nextOrder(existing),
    };
    return editing?componentsRepo.update(editing.id,input):componentsRepo.create(input);
  };
  const summary=existing.reduce((result,item)=>({
    max:result.max+item.maxMarks,
    pass:result.pass+(item.passMarks??0),
    weight:result.weight+(item.weightPercent??0),
  }),{max:0,pass:0,weight:0});
  const weightConfigured=existing.every(item=>item.weightPercent!==null);
  const weightValid=weightConfigured&&Math.abs(summary.weight-100)<0.001;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/35 p-3 backdrop-blur-sm sm:p-4">
      <div className="max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-2xl border border-border bg-card p-5 shadow-2xl sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div><p className="text-[9px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">EXAMINATION SETUP</p><h2 className="mt-1 text-lg font-semibold tracking-tight">Assessment components</h2><p className="mt-1 text-xs text-muted-foreground">Configure written papers, practicals and their mark allocation.</p></div>
          <Button variant="ghost" size="sm" onClick={onClose}>Close</Button>
        </div>
        {existing.length>0&&<div className="mt-5 grid grid-cols-3 gap-2">
          <div className="rounded-xl border border-border bg-muted/25 p-3"><p className="text-[10px] text-muted-foreground">Total marks</p><p className="mt-1 text-lg font-semibold tabular-nums">{summary.max}</p></div>
          <div className="rounded-xl border border-border bg-muted/25 p-3"><p className="text-[10px] text-muted-foreground">Pass marks</p><p className="mt-1 text-lg font-semibold tabular-nums">{summary.pass}</p></div>
          <div className="rounded-xl border border-border bg-muted/25 p-3"><p className="text-[10px] text-muted-foreground">Weight</p><p className="mt-1 text-lg font-semibold tabular-nums">{weightConfigured?`${summary.weight}%`:"—"}</p></div>
        </div>}
        {existing.length>0&&<div className="mt-4 space-y-2">
          {existing.slice().sort((a,b)=>a.order-b.order).map(component=><div key={component.id} className="flex items-center gap-3 rounded-xl border border-border/90 p-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-muted text-xs font-semibold tabular-nums">{component.order.toString().padStart(2,"0")}</div>
            <div className="min-w-0 flex-1"><p className="truncate text-[13px] font-semibold">{component.name}</p><p className="mt-0.5 text-[11px] text-muted-foreground">{component.maxMarks} marks{component.passMarks!==null?` · pass ${component.passMarks}`:""}{component.weightPercent!==null?` · ${component.weightPercent}%`:""}{component.subjectId?` · ${subjects.find(s=>s.id===component.subjectId)?.name??"Subject"}`:" · Overall"}</p></div>
            <Button size="icon-sm" variant="ghost" aria-label={`Edit ${component.name}`} onClick={()=>{setEditing(component);setShowForm(true);}}><Pencil className="size-4"/></Button>
            <Button size="icon-sm" variant="ghost" aria-label={`Delete ${component.name}`} onClick={()=>{if(window.confirm(`Delete assessment component ${component.name}?`)) void componentsRepo.remove(component.id);}}><Trash2 className="size-4"/></Button>
          </div>)}
        </div>}
        {existing.length===0&&<div className="mt-5 rounded-xl border border-dashed border-border bg-muted/15 px-4 py-8 text-center"><ClipboardList className="mx-auto size-5 text-muted-foreground"/><p className="mt-2 text-sm font-semibold">No components yet</p><p className="mt-1 text-xs text-muted-foreground">Add the parts that make up this assessment.</p></div>}
        {existing.length>0&&weightConfigured&&!weightValid&&<p className="mt-3 rounded-lg border border-warning/50 bg-warning/20 px-3 py-2 text-xs text-warning-foreground">Component weights currently total {summary.weight}%. A fully weighted assessment should total 100%.</p>}
        {existing.length>0&&weightValid&&<p className="mt-3 text-xs text-success">Assessment weights total 100%.</p>}
        <div className="mt-5 flex flex-wrap justify-end gap-2 border-t border-border pt-4">
          <Button variant="outline" onClick={onClose}>Done</Button>
          <Button onClick={()=>{setEditing(null);setShowForm(true);}}><Plus className="size-4"/> Add component</Button>
        </div>
      </div>
      {showForm&&<FormDialog
        title={editing?"Edit assessment component":"Add assessment component"}
        description="Keep mark values and weighting consistent with the examination structure."
        submitLabel={editing?"Save changes":"Save component"}
        onClose={closeForm}
        fields={fields}
        initial={{
          name:editing?.name??"",
          subjectId:editing?.subjectId??"",
          maxMarks:String(editing?.maxMarks??100),
          passMarks:editing?.passMarks==null?"":String(editing.passMarks),
          weightPercent:editing?.weightPercent==null?"":String(editing.weightPercent),
          order:String(editing?.order??nextOrder(existing)),
        }}
        onSubmit={save}
      />}
    </div>
  );
}
