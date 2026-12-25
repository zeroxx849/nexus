import type { MasteryEvidence, MistakeRecord, PrerequisiteLink, RevisionTask, StudySession, Topic } from "./schemas";
import { summarizeTopicMastery } from "./mastery";

export interface WeaknessFlag { topicId:string; reasons:string[]; priority:number; confidence:"low"|"medium"|"high"; }
export function findWeaknesses(topics:Topic[], evidence:MasteryEvidence[], mistakes:MistakeRecord[], links:PrerequisiteLink[], now=new Date()):WeaknessFlag[] {
 const flags:WeaknessFlag[]=[];
 for(const topic of topics.filter(t=>!t.archivedAt)){
  const summary=summarizeTopicMastery(topic.id,evidence); const reasons:string[]=[]; let priority=0;
  const weak=(["recall","application","understanding"] as const).filter(d=>summary.dimensions[d].evidenceCount>=2&&summary.dimensions[d].recentAverage!==null&&summary.dimensions[d].recentAverage<2.5);
  if(weak.length){reasons.push("Repeated low evidence in "+weak.join(", "));priority+=weak.length*3;}
  const open=mistakes.filter(m=>m.topicId===topic.id&&m.status==="open");
  if(open.length){reasons.push(open.length+" unresolved mistake(s)");priority+=Math.min(6,open.length*2);}
  const last=summary.lastEvidenceAt?new Date(summary.lastEvidenceAt).getTime():0;
  if(last && now.getTime()-last>14*86400000){reasons.push("No recent evidence for over 14 days");priority+=2;}
  if(!summary.totalEvidence){reasons.push("No mastery evidence recorded");priority+=1;} else if(summary.totalEvidence<2){reasons.push("Only one observation; more evidence is needed");priority+=1;}
  const prereq=links.filter(l=>l.topicId===topic.id).filter(l=>{const s=summarizeTopicMastery(l.requiresTopicId,evidence);return s.totalEvidence===0||(["recall","application","understanding"] as const).some(d=>s.dimensions[d].evidenceCount>=2&&s.dimensions[d].recentAverage!==null&&s.dimensions[d].recentAverage<2.5);});
  if(prereq.length){reasons.push("A prerequisite may need attention first");priority+=2;}
  const keyDimensions=["recall","understanding","application"] as const; const keyEvidence=keyDimensions.reduce((n,d)=>n+summary.dimensions[d].evidenceCount,0); const independentlyAssessed=keyDimensions.filter(d=>summary.dimensions[d].evidenceCount>=2).length; const confidence:WeaknessFlag["confidence"]=keyEvidence>=6&&independentlyAssessed>=2?"high":keyEvidence>=2&&independentlyAssessed>=1?"medium":"low"; if(reasons.length) flags.push({topicId:topic.id,reasons,priority,confidence});
 }
 return flags.sort((a,b)=>b.priority-a.priority);
}
export function nextRevisionInterval(outcome:"again"|"hard"|"good"|"easy",current:number):number {
 const bounded=(days:number)=>Math.min(3650,Math.max(1,days));
 if(outcome==="again")return 1;
 if(outcome==="hard")return bounded(Math.round(Math.max(1,current)*1.2));
 if(outcome==="good")return bounded(Math.max(2,Math.round(Math.max(1,current)*2)));
 return bounded(Math.max(4,Math.round(Math.max(1,current)*2.5)));
}
export function buildStudyPlan(topics:Topic[], flags:WeaknessFlag[], revisions:RevisionTask[], mistakes:MistakeRecord[], exams:{startDate:string;subjectIds:string[]}[], sessions:StudySession[], capacityMinutes:number, from=new Date()):{topicId:string;minutes:number;reason:string;priority:number}[]{
 const today=from.toISOString().slice(0,10); const used=sessions.filter(s=>s.plannedFor===today&&s.status!=="skipped").reduce((n,s)=>n+s.minutes,0);
 let remaining=Math.max(0,capacityMinutes-used); const alreadyPlanned=new Set(sessions.filter(s=>s.plannedFor===today&&s.status==="planned").map(s=>s.topicId)); const due=revisions.filter(r=>r.status!=="completed"&&r.dueAt.slice(0,10)<=today);
 const map=new Map(flags.map(f=>[f.topicId,f])); const result=[];
 const candidates=topics.filter(t=>!t.archivedAt&&!alreadyPlanned.has(t.id)).map(t=>{
  const f=map.get(t.id); const dueCount=due.filter(r=>r.topicId===t.id).length;
  const mistakeCount=mistakes.filter(m=>m.topicId===t.id&&m.status==="open").length;
  const followUpCount=mistakes.filter(m=>m.topicId===t.id&&m.status==="open"&&m.followUpAt!==null&&m.followUpAt.slice(0,10)<=today).length;
  const nextExam=exams.filter(e=>e.startDate>=today&&e.subjectIds.includes(t.subjectId)).sort((a,b)=>a.startDate.localeCompare(b.startDate))[0];
  const daysToExam=nextExam?Math.max(0,Math.round((new Date(nextExam.startDate+"T00:00:00").getTime()-new Date(today+"T00:00:00").getTime())/86400000)):null;
  const examUrgency=daysToExam===null?0:daysToExam<=7?4:daysToExam<=14?3:daysToExam<=30?2:1;
  const priority=(f?.priority??0)+dueCount*2+mistakeCount*2+followUpCount*2+examUrgency;
  return {topic:t,priority,reason:[f?.reasons[0],dueCount?dueCount+" revision(s) due":null,mistakeCount?mistakeCount+" open mistake(s)":null,followUpCount?followUpCount+" follow-up check(s) due":null,nextExam?"Exam in "+daysToExam+" day(s)":null].filter(Boolean).join(" · ")||"Continue syllabus coverage"};
 }).sort((a,b)=>b.priority-a.priority);
 for(const c of candidates){if(remaining<15)break;const minutes=Math.min(45,remaining);result.push({topicId:c.topic.id,minutes,reason:c.reason,priority:c.priority});remaining-=minutes;}
 return result;
}
