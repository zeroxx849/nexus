import "fake-indexeddb/auto";
import {afterEach,beforeEach,describe,expect,it} from "vitest";
import {NexusDatabase,setDbForTests} from "@/data/db";
import {levelsRepo,yearsRepo,subjectsRepo,chaptersRepo,topicsRepo,objectivesRepo,revisionRepo,revisionReviewsRepo,mistakesRepo,studySessionsRepo,studyCapacityRepo,masteryEvidenceRepo} from "@/data/repository";
let db:NexusDatabase;
beforeEach(()=>{db=new NexusDatabase("nexus-phase2-"+crypto.randomUUID());setDbForTests(db);});
afterEach(async()=>{setDbForTests(null);await db.delete();});
async function makeTopic(){
 const level=await levelsRepo.create({name:"Grade 12",description:""});
 const year=await yearsRepo.create({name:"2083",levelId:level.id,startDate:null,endDate:null,notes:""});
 const subject=await subjectsRepo.create({academicYearId:year.id,name:"Physics",code:"",description:""});
 const chapter=await chaptersRepo.create({subjectId:subject.id,title:"Mechanics",description:"",order:1});
 return topicsRepo.create({subjectId:subject.id,chapterId:chapter.id,title:"Motion",notes:"",order:1});
}
describe("Phase 2 local repositories",()=>{
 it("persists revision tasks and an immutable review trail",async()=>{
  const topic=await makeTopic();
  const task=await revisionRepo.create({topicId:topic.id,objectiveId:null,dueAt:"2026-12-24T09:00:00.000Z",intervalDays:1,status:"due",outcome:null,lastReviewedAt:null,notes:""});
  const reviewedAt="2026-12-24T10:00:00.000Z";
  await revisionRepo.recordReview(
   {revisionTaskId:task.id,topicId:topic.id,outcome:"good",intervalDays:2,reviewedAt,notes:""},
   {...task,dueAt:"2026-12-26T10:00:00.000Z",intervalDays:2,status:"due",outcome:"good",lastReviewedAt:reviewedAt},
  );
  const history=await revisionReviewsRepo.list();
  expect(history).toHaveLength(1);
  expect(history[0]?.revisionTaskId).toBe(task.id);
  expect((await revisionRepo.list())[0]?.intervalDays).toBe(2);
 });
 it("validates linked mistakes and study sessions",async()=>{
  const topic=await makeTopic();
  const objective=await objectivesRepo.create({subjectId:topic.subjectId,topicId:topic.id,text:"Explain motion",order:1});
  const mistake=await mistakesRepo.create({topicId:topic.id,objectiveId:objective.id,title:"Sign error",description:"",cause:"careless_error",correction:"Check signs",status:"open",followUpAt:null});
  const session=await studySessionsRepo.create({topicId:topic.id,plannedFor:"2026-12-24",minutes:30,priority:"normal",status:"planned",notes:""});
  expect((await mistakesRepo.list())[0]?.id).toBe(mistake.id);
  expect((await studySessionsRepo.list())[0]?.id).toBe(session.id);
 });
 it("preserves a successful review interval when fresh evidence is recorded",async()=>{
  const topic=await makeTopic();
  const task=await revisionRepo.create({topicId:topic.id,objectiveId:null,dueAt:"2027-01-10T09:00:00.000Z",intervalDays:16,status:"due",outcome:"good",lastReviewedAt:"2026-12-24T09:00:00.000Z",notes:""});
  await masteryEvidenceRepo.create({topicId:topic.id,objectiveId:null,dimension:"recall",level:3,evidenceType:"closed_book_recall",occurredAt:"2026-12-25T10:00:00.000Z",notes:""});
  const updated=(await revisionRepo.list())[0];
  expect(updated?.intervalDays).toBe(16);
  expect(updated?.outcome).toBe("good");
  expect(updated?.lastReviewedAt).toBe("2026-12-24T09:00:00.000Z");
  expect(updated?.dueAt).toBe("2026-12-26T10:00:00.000Z");
 });
 it("supports updating and deleting mistake and session records",async()=>{
  const topic=await makeTopic();
  const mistake=await mistakesRepo.create({topicId:topic.id,objectiveId:null,title:"Initial error",description:"Old note",cause:"concept_gap",correction:"Old correction",status:"open",followUpAt:null});
  const updatedMistake=await mistakesRepo.update(mistake.id,{topicId:topic.id,objectiveId:null,title:"Corrected title",description:"Updated note",cause:"method_error",correction:"Updated correction",status:"resolved",followUpAt:null});
  expect(updatedMistake.title).toBe("Corrected title");
  expect(updatedMistake.status).toBe("resolved");
  await mistakesRepo.remove(mistake.id);
  expect(await mistakesRepo.list()).toHaveLength(0);

  const session=await studySessionsRepo.create({topicId:topic.id,plannedFor:"2026-12-24",minutes:30,priority:"normal",status:"planned",notes:""});
  const updatedSession=await studySessionsRepo.update(session.id,{topicId:topic.id,plannedFor:"2026-12-25",minutes:45,priority:"high",status:"completed",notes:"Updated"});
  expect(updatedSession.plannedFor).toBe("2026-12-25");
  expect(updatedSession.minutes).toBe(45);
  await studySessionsRepo.remove(session.id);
  expect(await studySessionsRepo.list()).toHaveLength(0);
 });
 it("creates generated planner sessions atomically",async()=>{
  const topic=await makeTopic();
  const valid={topicId:topic.id,plannedFor:"2026-12-24",minutes:30,priority:"normal" as const,status:"planned" as const,notes:"Suggested"};
  await expect(studySessionsRepo.createMany([valid,{...valid,topicId:"00000000-0000-4000-8000-000000000000"}])).rejects.toThrow();
  expect(await studySessionsRepo.list()).toHaveLength(0);
  const rows=await studySessionsRepo.createMany([valid,{...valid,plannedFor:"2026-12-25"}]);
  expect(rows).toHaveLength(2);
  expect(await studySessionsRepo.list()).toHaveLength(2);
 });
 it("persists daily planner capacity in local metadata",async()=>{
  await studyCapacityRepo.setDailyCapacity(180);
  expect(await studyCapacityRepo.getDailyCapacity()).toBe(180);
  await studyCapacityRepo.setDailyCapacity(900);
  expect(await studyCapacityRepo.getDailyCapacity()).toBe(720);
 });
 it("automatically queues a first revision when mastery evidence is recorded",async()=>{
  const topic=await makeTopic();
  await masteryEvidenceRepo.create({topicId:topic.id,objectiveId:null,dimension:"understanding",level:2,evidenceType:"self_explanation",occurredAt:"2026-12-24T10:00:00.000Z",notes:""});
  await masteryEvidenceRepo.create({topicId:topic.id,objectiveId:null,dimension:"recall",level:3,evidenceType:"closed_book_recall",occurredAt:"2026-12-24T11:00:00.000Z",notes:""});
  const tasks=await revisionRepo.list();
  expect(tasks).toHaveLength(1);
  expect(tasks[0]?.topicId).toBe(topic.id);
  expect(tasks[0]?.intervalDays).toBe(1);
 });
});
