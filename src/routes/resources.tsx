import { createFileRoute } from "@tanstack/react-router";
import { Archive, ArchiveRestore, ExternalLink, Library, Plus, Search } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { FormDialog, type Field } from "@/components/app/form-dialog";
import { asNullableText, asText } from "@/components/app/form-values";
import { DataState, EmptyState, PageHeader, Section } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { chaptersRepo, resourcesRepo, subjectsRepo, topicsRepo } from "@/data/repository";
import { useLive } from "@/data/use-live";
import { RESOURCE_KINDS, RESOURCE_KIND_LABELS, type Resource, type Subject } from "@/domain/schemas";

export const Route = createFileRoute("/resources")({
  head: () => ({ meta: [{ title: "Resources · Nexus" }, { name: "description", content: "Organise your books, notes, videos and study links." }] }),
  component: ResourcesPage,
});

function ResourcesPage() {
  const data=useLive(async()=>{const [resources,subjects,chapters,topics]=await Promise.all([resourcesRepo.list(),subjectsRepo.list(),chaptersRepo.list(),topicsRepo.list()]);return {resources,subjects,chapters,topics};},[]);
  const [adding,setAdding]=useState(false);
  const [editing,setEditing]=useState<string|null>(null);
  const [showArchived,setShowArchived]=useState(false);
  const [query,setQuery]=useState("");
  const resources=(data.data?.resources??[]).filter(r=>(showArchived? r.archivedAt!==null : r.archivedAt===null) && [r.title,r.notes,r.url,r.location].join(" ").toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())).sort((a,b)=>a.title.localeCompare(b.title));
  const archive=async(id:string,archived:boolean)=>{try{await resourcesRepo.setArchived(id,archived);toast.success(archived?"Resource archived.":"Resource restored.");}catch(e){toast.error(e instanceof Error?e.message:"Could not update resource.");}};
  return <div className="space-y-6">
    <PageHeader title="Resources" eyebrow="STUDY LIBRARY" description="Keep useful books, notes, videos, documents and websites connected to your syllabus." actions={<Button onClick={()=>setAdding(true)}><Plus className="size-4"/> Add resource</Button>}/>
    <DataState loading={data.loading} error={data.error}/>
    {data.data && <Section title="Your resources" description={`${resources.length} ${showArchived?"archived ":""}resource${resources.length===1?"":"s"}`} actions={<Button size="sm" variant="outline" onClick={()=>setShowArchived(v=>!v)}>{showArchived?"Show active":"Show archived"}</Button>}>
      <div className="relative mb-3"><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"/><Input aria-label="Search resources" className="pl-9" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search title, notes, link or location…"/></div>
      {resources.length ? <div className="grid gap-3 md:grid-cols-2">{resources.map(r=><div key={r.id} className="rounded-lg border p-4"><div className="flex items-start justify-between gap-2"><div className="min-w-0"><p className="font-medium">{r.title}</p><p className="mt-1 text-xs text-muted-foreground">{RESOURCE_KIND_LABELS[r.kind]}{data.data?.subjects.find(s=>s.id===r.subjectId)?.name?` · ${data.data.subjects.find(s=>s.id===r.subjectId)?.name}`:""}</p></div><div className="flex shrink-0 gap-1"><Button size="sm" variant="ghost" onClick={()=>setEditing(r.id)}>Edit</Button><Button size="icon-sm" variant="ghost" aria-label={`${showArchived?"Restore":"Archive"} ${r.title}`} onClick={()=>void archive(r.id,!showArchived)}>{showArchived?<ArchiveRestore className="size-4"/>:<Archive className="size-4"/>}</Button></div></div>{r.url && <a href={r.url} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-sm text-primary hover:underline">{r.url}<ExternalLink className="size-3"/></a>}{r.location && <p className="mt-2 text-xs text-muted-foreground">{r.location}</p>}{r.notes && <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">{r.notes}</p>}</div>)}</div> : <EmptyState icon={Library} title={showArchived?"No archived resources":"Your study library is empty"} description="Add a resource and link it to a subject or topic when relevant." action={!showArchived?<Button onClick={()=>setAdding(true)}><Plus className="size-4"/> Add resource</Button>:undefined}/>}
    </Section>}
    {(adding||editing) && data.data && <ResourceForm resource={editing?data.data.resources.find(r=>r.id===editing)??null:null} subjects={data.data.subjects} chapters={data.data.chapters} topics={data.data.topics} subjectsAll={data.data.subjects} onClose={()=>{setAdding(false);setEditing(null);}}/>}
  </div>;
}

function ResourceForm({resource,subjects,chapters,topics,subjectsAll,onClose}:{resource:Resource|null;subjects:Subject[];chapters:import("@/domain/schemas").Chapter[];topics:import("@/domain/schemas").Topic[];subjectsAll:Subject[];onClose:()=>void}) {
  const fields:Field[]=[
    {name:"title",label:"Title",type:"text",required:true},
    {name:"kind",label:"Type",type:"select",required:true,options:RESOURCE_KINDS.map(k=>({value:k,label:RESOURCE_KIND_LABELS[k]}))},
    {name:"url",label:"Website link",type:"text",placeholder:"https://…"},
    {name:"location",label:"File or book location",type:"text",placeholder:"Folder, shelf or device location"},
    {name:"subjectId",label:"Subject",type:"select",options:subjects.filter(s=>s.archivedAt===null||s.id===resource?.subjectId).map(s=>({value:s.id,label:s.name})),noneLabel:"Not linked"},
    {name:"chapterId",label:"Chapter",type:"select",options:chapters.filter(ch=>ch.archivedAt===null||ch.id===resource?.chapterId).map(ch=>({value:ch.id,label:`${subjectsAll.find(s=>s.id===ch.subjectId)?.name??"Subject"} › ${ch.title}`})),noneLabel:"Not linked",help:"Choose a chapter from the selected subject."},
    {name:"topicId",label:"Topic",type:"select",options:topics.filter(t=>t.archivedAt===null||t.id===resource?.topicId).map(t=>({value:t.id,label:`${subjectsAll.find(s=>s.id===t.subjectId)?.name??"Subject"} › ${chapters.find(ch=>ch.id===t.chapterId)?.title??"Chapter"} › ${t.title}`})),noneLabel:"Not linked",help:"Choose a topic from the selected subject and chapter."},
    {name:"notes",label:"Notes",type:"textarea"},
  ];
  return <FormDialog title={resource?"Edit resource":"Add resource"} description="Connect this material to the relevant part of your syllabus so it is easy to find later." submitLabel={resource?"Save changes":"Add resource"} onClose={onClose} fields={fields} initial={{title:resource?.title??"",kind:resource?.kind??"book",url:resource?.url??"",location:resource?.location??"",subjectId:resource?.subjectId??"",chapterId:resource?.chapterId??"",topicId:resource?.topicId??"",notes:resource?.notes??""}} onSubmit={v=>{const input={title:asText(v["title"]),kind:asText(v["kind"]) as (typeof RESOURCE_KINDS)[number],url:asText(v["url"]),location:asText(v["location"]),notes:asText(v["notes"]),subjectId:asNullableText(v["subjectId"]),chapterId:asNullableText(v["chapterId"]),topicId:asNullableText(v["topicId"])};return resource?resourcesRepo.update(resource.id,input):resourcesRepo.create(input);}}/>;
}
