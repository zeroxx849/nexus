import {describe,expect,it} from "vitest";
import {findWeaknesses,nextRevisionInterval,buildStudyPlan} from "@/domain/planning";
import type {Topic,MasteryEvidence,MistakeRecord,RevisionTask,ExamResult,AssessmentComponent} from "@/domain/schemas";
import { buildDailyBriefing, buildAcademicTimeline, forecastSubjectReadiness } from "@/domain/phase3-insights";
const topic=(id:string):Topic=>({id,subjectId:"s",chapterId:"c",title:id,notes:"",order:1,createdAt:"2026-01-01T00:00:00Z",updatedAt:"2026-01-01T00:00:00Z",archivedAt:null});
const ev=(id:string,dimension:MasteryEvidence["dimension"],level:number):MasteryEvidence=>({id,topicId:"t1",objectiveId:null,dimension,level,evidenceType:"practice_question",occurredAt:"2026-12-01T00:00:00Z",notes:"",createdAt:"2026-12-01T00:00:00Z",updatedAt:"2026-12-01T00:00:00Z"});
describe("Phase 2 planning rules",()=>{
 it("uses repeated weak evidence and open mistakes as explainable weakness flags",()=>{
  const evidence=[ev("1","recall",1),ev("2","recall",1),ev("3","application",1),ev("4","application",1)];
  const mistake={id:"m",topicId:"t1",objectiveId:null,title:"Error",description:"",cause:"concept_gap",correction:"",status:"open",followUpAt:null,createdAt:"2026-12-01T00:00:00Z",updatedAt:"2026-12-01T00:00:00Z"} as MistakeRecord;
  const result=findWeaknesses([topic("t1")],evidence,[mistake],[],new Date("2026-12-24T00:00:00Z"));
  expect(result[0]?.reasons.some(x=>x.includes("Repeated low evidence"))).toBe(true);
  expect(result[0]?.reasons.some(x=>x.includes("unresolved mistake"))).toBe(true);
 });
 it("flags every repeatedly weak learning dimension, not only the single lowest one",()=>{
  const evidence=[ev("r1","recall",1),ev("r2","recall",1),ev("a1","application",2),ev("a2","application",2),ev("u1","understanding",4),ev("u2","understanding",4)];
  const result=findWeaknesses([topic("t1")],evidence,[],[],new Date("2026-12-02T00:00:00Z"));
  expect(result[0]?.reasons[0]).toContain("recall, application");
 });
 it("keeps weakness confidence low when evidence covers exposure only",()=>{
  const evidence=[ev("e1","exposure",4),ev("e2","exposure",4),ev("e3","exposure",4),ev("e4","exposure",4)];
  const result=findWeaknesses([topic("t1")],evidence,[],[],new Date("2026-12-24T00:00:00Z"));
  expect(result[0]?.confidence).toBe("low");
 });
 it("raises confidence only when multiple core dimensions have repeated evidence",()=>{
  const evidence=[ev("r1","recall",2),ev("r2","recall",2),ev("a1","application",2),ev("a2","application",2),ev("u1","understanding",2),ev("u2","understanding",2)];
  const result=findWeaknesses([topic("t1")],evidence,[],[],new Date("2026-12-02T00:00:00Z"));
  expect(result[0]?.confidence).toBe("high");
 });
 it("prioritises due mistake follow-up checks",()=>{
  const mistake={id:"m",topicId:"t1",objectiveId:null,title:"Error",description:"",cause:"concept_gap",correction:"",status:"open",followUpAt:"2026-12-23T00:00:00.000Z",createdAt:"2026-12-20T00:00:00.000Z",updatedAt:"2026-12-20T00:00:00.000Z"} as MistakeRecord;
  const plan=buildStudyPlan([topic("t1")],[],[],[mistake],[],[],60,new Date("2026-12-24T12:00:00Z"));
  expect(plan[0]?.reason).toContain("follow-up check(s) due");
 });
 it("prioritises nearer examinations and avoids duplicate planned topics",()=>{
  const sessions=[{id:"x",topicId:"t1",plannedFor:"2026-12-24",minutes:15,priority:"normal" as const,status:"planned" as const,notes:"",createdAt:"",updatedAt:""}];
  const plan=buildStudyPlan([topic("t1"),topic("t2")],[],[],[],[{startDate:"2026-12-26",subjectIds:["s"]}],sessions,90,new Date("2026-12-24T12:00:00Z"));
  expect(plan.some(item=>item.topicId==="t1")).toBe(false);
  expect(plan[0]?.reason).toContain("Exam in 2 day(s)");
 });
 it("does not label a merely lowest but strong dimension as a weakness",()=>{
  const strong=[ev("a","recall",4),ev("b","recall",4),ev("c","understanding",4),ev("d","understanding",4)];
  expect(findWeaknesses([topic("t1")],strong,[],[],new Date("2026-12-02T00:00:00Z"))).toEqual([]);
 });
 it("uses bounded interval multipliers for revision ratings",()=>{
  expect(nextRevisionInterval("again",9)).toBe(1);
  expect(nextRevisionInterval("hard",5)).toBe(6);
  expect(nextRevisionInterval("good",3)).toBe(6);
  expect(nextRevisionInterval("easy",2)).toBe(5);
  expect(nextRevisionInterval("easy",3650)).toBe(3650);
 });
 it("counts only revision deadlines that have actually passed",()=>{
  const task=(id:string,dueAt:string):RevisionTask=>({id,topicId:"t1",objectiveId:null,dueAt,intervalDays:1,status:"due",outcome:null,lastReviewedAt:null,notes:"",createdAt:"",updatedAt:""});
  const revisions=[task("past","2026-12-24T11:59:00.000Z"),task("future","2026-12-24T12:01:00.000Z")];
  const plan=buildStudyPlan([topic("t1")],[],revisions,[],[],[],60,new Date("2026-12-24T12:00:00.000Z"),"2026-12-24");
  expect(plan[0]?.reason).toContain("1 revision(s) due");
 });
 it("respects remaining daily study capacity",()=>{
  const sessions=[{id:"x",topicId:"t1",plannedFor:"2026-12-24",minutes:60,priority:"normal" as const,status:"completed" as const,notes:"",createdAt:"",updatedAt:""}];
  const plan=buildStudyPlan([topic("t1"),topic("t2")],[],[],[],[],sessions,90,new Date("2026-12-24T12:00:00"));
  expect(plan.reduce((n,p)=>n+p.minutes,0)).toBeLessThanOrEqual(30);
 });
});


describe("Phase 3 academic insights",()=>{
 it("builds a reasoned daily briefing from due work and near-term exams",()=>{
  const items=buildDailyBriefing({
   now:new Date("2026-12-25T10:00:00.000Z"),
   revisions:[{id:"r",topicId:"t1",objectiveId:null,dueAt:"2026-12-24T10:00:00.000Z",intervalDays:2,status:"due",outcome:null,lastReviewedAt:null,notes:"",createdAt:"2026-12-20T00:00:00Z",updatedAt:"2026-12-20T00:00:00Z"}],
   prompts:[],mistakes:[],
   examinations:[{id:"e",title:"Terminal",kind:"terminal",academicYearId:null,subjectIds:["s"],startDate:"2026-12-30",endDate:null,startTime:null,location:"",resultScale:"marks",passPercentage:null,preparationNotes:"",createdAt:"2026-12-01T00:00:00Z",updatedAt:"2026-12-01T00:00:00Z"}],
   sessions:[],
  });
  expect(items.map((item)=>item.kind)).toEqual(["revision","exam"]);
  expect(items[0]?.reason).toContain("scheduled review");
 });
 it("withholds readiness ranges until three distinct scored exam sittings exist",()=>{
  const result=(id:string,marks:number):ExamResult=>({id,examinationId:id,subjectId:"s",componentId:null,satAt:"2026-12-20T00:00:00Z",marksAwarded:marks,maxMarks:100,grade:"",topicIds:[],objectiveIds:[],notes:"",createdAt:"2026-12-20T00:00:00Z",updatedAt:"2026-12-20T00:00:00Z"});
  expect(forecastSubjectReadiness([result("a",60),result("b",70)],"s").available).toBe(false);
  const forecast=forecastSubjectReadiness([result("a",60),result("b",70),result("c",80)],"s");
  expect(forecast.available).toBe(true);
  expect(forecast.low).toBeLessThanOrEqual(forecast.midpoint!);
  expect(forecast.high).toBeGreaterThanOrEqual(forecast.midpoint!);
  expect(forecast.sampleCount).toBe(3);
 });
 it("withholds a component-based forecast until every configured component is recorded",()=>{
  const make=(id:string,componentId:string,marks:number):ExamResult=>({id,examinationId:"exam-a",subjectId:"s",componentId,satAt:"2026-12-20T00:00:00Z",marksAwarded:marks,maxMarks:50,grade:"",topicIds:[],objectiveIds:[],notes:"",createdAt:"2026-12-20T00:00:00Z",updatedAt:"2026-12-20T00:00:00Z"});
  const component=(id:string):AssessmentComponent=>({id,examinationId:"exam-a",subjectId:"s",name:id,maxMarks:50,passMarks:null,weightPercent:null,order:1,createdAt:"2026-12-01T00:00:00Z",updatedAt:"2026-12-01T00:00:00Z"});
  const forecast=forecastSubjectReadiness([make("r1","written",35)],"s",[component("written"),component("practical")]);
  expect(forecast.sampleCount).toBe(0);
 });
 it("counts component rows from one exam as one readiness sample",()=>{
  const make=(id:string,componentId:string,marks:number):ExamResult=>({id,examinationId:"same-exam",subjectId:"s",componentId,satAt:"2026-12-20T00:00:00Z",marksAwarded:marks,maxMarks:50,grade:"",topicIds:[],objectiveIds:[],notes:"",createdAt:"2026-12-20T00:00:00Z",updatedAt:"2026-12-20T00:00:00Z"});
  const forecast=forecastSubjectReadiness([make("1","a",30),make("2","b",40)],"s");
  expect(forecast.available).toBe(false);
  expect(forecast.sampleCount).toBe(1);
 });
 it("includes exam results and focus sessions in the academic timeline",()=>{
  const result:ExamResult={id:"result",examinationId:"exam",subjectId:"s",componentId:null,satAt:"2026-12-20T00:00:00Z",marksAwarded:70,maxMarks:100,grade:"",topicIds:[],objectiveIds:[],notes:"",createdAt:"2026-12-20T00:00:00Z",updatedAt:"2026-12-20T00:00:00Z"};
  const timeline=buildAcademicTimeline({
   examResults:[result],examinations:[],focusSessions:[],revisionReviews:[],mistakes:[],studySessions:[],retrievalAttempts:[],masteryEvidence:[],
  });
  expect(timeline[0]?.kind).toBe("exam");
  expect(timeline[0]?.detail).toContain("70/100");
 });
});
