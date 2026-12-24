import { createFileRoute } from "@tanstack/react-router";
import { CalendarDays, ClipboardList, Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { FormDialog, type Field } from "@/components/app/form-dialog";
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
            return <div key={exam.id} className="rounded-lg border border-border p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h2 className="font-semibold">{exam.title}</h2><span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">{EXAM_KIND_LABELS[exam.kind]}</span></div><p className="mt-1 text-sm text-muted-foreground">{formatDate(exam.startDate)}{exam.startTime? ` · ${exam.startTime}`:""}{exam.endDate? ` – ${formatDate(exam.endDate)}`:""}</p><p className="mt-1 text-xs text-muted-foreground">{subjects.map(s=>s.name).join(", ") || "No subjects linked"}{exam.location? ` · ${exam.location}`:""}</p></div>
                <div className="flex shrink-0 gap-2"><div className="min-w-20 rounded-md bg-muted/60 px-3 py-2 text-center"><p className="text-lg font-semibold tabular-nums">{days<0?"—":days===0?"Today":days}</p><p className="text-[11px] text-muted-foreground">{days<0?"Past":days===0?"Exam day":"days left"}</p></div><Button size="sm" variant="outline" onClick={()=>setEditingExam(exam.id)}>Edit</Button><Button size="sm" onClick={()=>setComponentExam(exam.id)}>Components</Button><Button size="icon-sm" variant="ghost" aria-label={`Delete ${exam.title}`} onClick={()=>{if(window.confirm(`Permanently delete ${exam.title} and its assessment components?`)) void examsRepo.remove(exam.id);}}><Trash2 className="size-4"/></Button></div>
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
  const [showForm,setShowForm]=useState(false);
  const fields:Field[]=[{name:"name",label:"Component name",type:"text",required:true},{name:"subjectId",label:"Subject",type:"select",options:subjects.map(s=>({value:s.id,label:s.name})),noneLabel:"Overall"},{name:"maxMarks",label:"Full marks",type:"number",required:true},{name:"passMarks",label:"Pass marks",type:"number"},{name:"weightPercent",label:"Weight (%)",type:"number"},{name:"order",label:"Display order",type:"number",required:true}];
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"><div className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-xl border bg-background p-5 shadow-xl"><div className="flex items-center justify-between"><h2 className="font-semibold">Assessment components</h2><Button variant="ghost" size="sm" onClick={onClose}>Close</Button></div><div className="mt-4 space-y-2">{existing.map(c=><div key={c.id} className="flex items-center justify-between gap-2 rounded-md border p-3 text-sm"><div><p className="font-medium">{c.order}. {c.name}</p><p className="text-muted-foreground">{c.maxMarks} marks{c.passMarks!==null?` · pass ${c.passMarks}`:""}{c.weightPercent!==null?` · ${c.weightPercent}%`:""}</p></div><Button size="icon-sm" variant="ghost" aria-label={`Delete ${c.name}`} onClick={()=>{if(window.confirm(`Delete assessment component ${c.name}?`)) void componentsRepo.remove(c.id);}}><Trash2 className="size-4"/></Button></div>)}</div><div className="mt-4">{!showForm?<Button onClick={()=>setShowForm(true)}><Plus className="size-4"/> Add component</Button>:<FormDialog title="Add assessment component" submitLabel="Save component" onClose={()=>setShowForm(false)} fields={fields} initial={{name:"",subjectId:"",maxMarks:"100",passMarks:"",weightPercent:"",order:String(nextOrder(existing))}} onSubmit={v=>componentsRepo.create({examinationId,subjectId:asNullableText(v["subjectId"]),name:asText(v["name"]),maxMarks:asNullableNumber(v["maxMarks"])??0,passMarks:asNullableNumber(v["passMarks"]),weightPercent:asNullableNumber(v["weightPercent"]),order:asNullableNumber(v["order"])??nextOrder(existing)})}/>}</div></div></div>;
}
