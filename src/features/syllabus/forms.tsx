import { FormDialog, type Option } from "@/components/app/form-dialog";
import { asNullableNumber, asNullableText, asText } from "@/components/app/form-values";
import {
  chaptersRepo,
  levelsRepo,
  subjectsRepo,
  topicsRepo,
  yearsRepo,
} from "@/data/repository";
import type { AcademicLevel, AcademicYear, Chapter, Subject, Topic } from "@/domain/schemas";

export function LevelForm({ level, onClose }: { level: AcademicLevel | null; onClose: () => void }) {
  return (
    <FormDialog
      title={level ? "Edit academic level" : "Add academic level"}
      description="A level is a stage of study, such as Grade 11, +2 Science or Bachelor first year."
      submitLabel={level ? "Save changes" : "Add level"}
      onClose={onClose}
      fields={[
        { name: "name", label: "Name", type: "text", required: true, placeholder: "Grade 12" },
        { name: "description", label: "Description", type: "textarea" },
      ]}
      initial={{ name: level?.name ?? "", description: level?.description ?? "" }}
      onSubmit={(v) => {
        const input = { name: asText(v["name"]), description: asText(v["description"]) };
        return level ? levelsRepo.update(level.id, input) : levelsRepo.create(input);
      }}
    />
  );
}

export function YearForm({
  year,
  levels,
  onClose,
}: {
  year: AcademicYear | null;
  levels: AcademicLevel[];
  onClose: () => void;
}) {
  const levelOptions: Option[] = levels
    .filter((l) => l.archivedAt === null || l.id === year?.levelId)
    .map((l) => ({ value: l.id, label: l.name }));
  return (
    <FormDialog
      title={year ? "Edit academic year" : "Add academic year"}
      description="Dates are stored as Gregorian (AD) dates. You can put the BS year in the name, for example “2082/83”."
      submitLabel={year ? "Save changes" : "Add academic year"}
      onClose={onClose}
      fields={[
        { name: "name", label: "Name", type: "text", required: true, placeholder: "2082/83" },
        { name: "levelId", label: "Level", type: "select", options: levelOptions, noneLabel: "No level" },
        { name: "startDate", label: "Start date", type: "date" },
        { name: "endDate", label: "End date", type: "date" },
        { name: "notes", label: "Notes", type: "textarea" },
      ]}
      initial={{
        name: year?.name ?? "",
        levelId: year?.levelId ?? "",
        startDate: year?.startDate ?? "",
        endDate: year?.endDate ?? "",
        notes: year?.notes ?? "",
      }}
      onSubmit={(v) => {
        const input = {
          name: asText(v["name"]),
          levelId: asNullableText(v["levelId"]),
          startDate: asNullableText(v["startDate"]),
          endDate: asNullableText(v["endDate"]),
          notes: asText(v["notes"]),
        };
        return year ? yearsRepo.update(year.id, input) : yearsRepo.create(input);
      }}
    />
  );
}

export function SubjectForm({
  subject,
  years,
  defaultYearId,
  onClose,
}: {
  subject: Subject | null;
  years: AcademicYear[];
  defaultYearId: string | null;
  onClose: () => void;
}) {
  const yearOptions: Option[] = years
    .filter((y) => y.archivedAt === null || y.id === subject?.academicYearId)
    .map((y) => ({ value: y.id, label: y.name }));
  return (
    <FormDialog
      title={subject ? "Edit subject" : "Add subject"}
      submitLabel={subject ? "Save changes" : "Add subject"}
      onClose={onClose}
      fields={[
        { name: "name", label: "Name", type: "text", required: true, placeholder: "Physics" },
        { name: "academicYearId", label: "Academic year", type: "select", options: yearOptions, required: true },
        { name: "code", label: "Subject code", type: "text", placeholder: "Phy. 1021" },
        { name: "description", label: "Description", type: "textarea" },
      ]}
      initial={{
        name: subject?.name ?? "",
        academicYearId: subject?.academicYearId ?? defaultYearId ?? yearOptions[0]?.value ?? "",
        code: subject?.code ?? "",
        description: subject?.description ?? "",
      }}
      onSubmit={(v) => {
        const input = {
          name: asText(v["name"]),
          academicYearId: asText(v["academicYearId"]),
          code: asText(v["code"]),
          description: asText(v["description"]),
        };
        return subject ? subjectsRepo.update(subject.id, input) : subjectsRepo.create(input);
      }}
    />
  );
}

export function ChapterForm({
  chapter,
  subjectId,
  nextPosition,
  onClose,
}: {
  chapter: Chapter | null;
  subjectId: string;
  nextPosition: number;
  onClose: () => void;
}) {
  return (
    <FormDialog
      title={chapter ? "Edit chapter" : "Add chapter"}
      submitLabel={chapter ? "Save changes" : "Add chapter"}
      onClose={onClose}
      fields={[
        { name: "title", label: "Title", type: "text", required: true },
        { name: "order", label: "Position", type: "number", required: true, help: "Chapters are listed in this order." },
        { name: "description", label: "Description", type: "textarea" },
      ]}
      initial={{
        title: chapter?.title ?? "",
        order: String(chapter?.order ?? nextPosition),
        description: chapter?.description ?? "",
      }}
      onSubmit={(v) => {
        const input = {
          subjectId,
          title: asText(v["title"]),
          order: asNullableNumber(v["order"]) ?? nextPosition,
          description: asText(v["description"]),
        };
        return chapter ? chaptersRepo.update(chapter.id, input) : chaptersRepo.create(input);
      }}
    />
  );
}

export function TopicForm({
  topic,
  subjectId,
  chapterId,
  chapters,
  nextPosition,
  onClose,
}: {
  topic: Topic | null;
  subjectId: string;
  chapterId: string;
  chapters: Chapter[];
  nextPosition: number;
  onClose: () => void;
}) {
  return (
    <FormDialog
      title={topic ? "Edit topic" : "Add topic"}
      submitLabel={topic ? "Save changes" : "Add topic"}
      onClose={onClose}
      fields={[
        { name: "title", label: "Title", type: "text", required: true },
        {
          name: "chapterId",
          label: "Chapter",
          type: "select",
          required: true,
          options: chapters
            .filter((c) => c.archivedAt === null || c.id === chapterId)
            .map((c) => ({ value: c.id, label: c.title })),
        },
        { name: "order", label: "Position", type: "number", required: true },
        { name: "notes", label: "Notes", type: "textarea", help: "English, नेपाली or both." },
      ]}
      initial={{
        title: topic?.title ?? "",
        chapterId: topic?.chapterId ?? chapterId,
        order: String(topic?.order ?? nextPosition),
        notes: topic?.notes ?? "",
      }}
      onSubmit={(v) => {
        const input = {
          subjectId,
          chapterId: asText(v["chapterId"]),
          title: asText(v["title"]),
          order: asNullableNumber(v["order"]) ?? nextPosition,
          notes: asText(v["notes"]),
        };
        return topic ? topicsRepo.update(topic.id, input) : topicsRepo.create(input);
      }}
    />
  );
}