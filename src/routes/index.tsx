import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, BookOpen, CalendarDays, ClipboardList, Library, Target } from "lucide-react";
import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DataState, EmptyState, PageHeader, Section } from "@/components/app/page";
import { useLive } from "@/data/use-live";
import { examsRepo, objectivesRepo, resourcesRepo, subjectsRepo, topicsRepo } from "@/data/repository";
import { useApp } from "@/features/shell/app-context";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Dashboard · Nexus" },
      { name: "description", content: "Your academic overview in Nexus." },
    ],
  }),
  component: DashboardPage,
});

function DashboardPage() {
  const { today, formatDate } = useApp();
  const data = useLive(async () => {
    const [subjects, topics, objectives, exams, resources] = await Promise.all([
      subjectsRepo.list(),
      topicsRepo.list(),
      objectivesRepo.list(),
      examsRepo.list(),
      resourcesRepo.list(),
    ]);
    return { subjects, topics, objectives, exams, resources };
  }, []);

  const active = useMemo(() => {
    if (!data.data) return null;
    const live = <T extends { archivedAt?: string | null }>(items: T[]) =>
      items.filter((item) => !item.archivedAt);
    const exams = data.data.exams
      .filter((exam) => exam.startDate >= today)
      .sort((a, b) => a.startDate.localeCompare(b.startDate))
      .slice(0, 5);
    return {
      subjects: live(data.data.subjects).length,
      topics: live(data.data.topics).length,
      objectives: live(data.data.objectives).length,
      resources: live(data.data.resources).length,
      exams,
    };
  }, [data.data, today]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="YOUR ACADEMIC WORKSPACE"
        title="Dashboard"
        description="A clear view of what you have organised and what is coming next."
        actions={
          <Link to="/syllabus" className="inline-flex h-9 items-center gap-2 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary/90">
            Open syllabus <ArrowRight className="size-4" aria-hidden />
          </Link>
        }
      />

      <DataState loading={data.loading} error={data.error} />

      {active && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard icon={BookOpen} label="Subjects" value={active.subjects} />
            <MetricCard icon={Target} label="Topics" value={active.topics} />
            <MetricCard icon={ClipboardList} label="Learning objectives" value={active.objectives} />
            <MetricCard icon={Library} label="Resources" value={active.resources} />
          </div>

          <Section
            title="Upcoming examinations"
            description="Only examinations dated today or later are shown."
            actions={<Link to="/examinations" className="text-xs font-medium text-primary hover:underline">All examinations</Link>}
          >
            {active.exams.length ? (
              <div className="divide-y divide-border">
                {active.exams.map((exam) => (
                  <div key={exam.id} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="font-medium text-foreground">{exam.title}</p>
                      <p className="text-xs text-muted-foreground">{exam.kind.replaceAll("_", " ")}</p>
                    </div>
                    <p className="shrink-0 text-sm tabular-nums text-muted-foreground">{formatDate(exam.startDate)}</p>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={CalendarDays}
                title="No upcoming examinations"
                description="When you add an examination, its date and countdown will appear here."
                action={<Link to="/examinations" className="text-sm font-medium text-primary hover:underline">Add an examination</Link>}
              />
            )}
          </Section>

          <Section title="Build your Academic Brain" description="Start with a small, accurate structure. You can expand it as your syllabus becomes clearer.">
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              <QuickLink to="/syllabus" title="Organise your syllabus" detail="Create academic years, subjects, chapters and topics." />
              <QuickLink to="/examinations" title="Plan examinations" detail="Record dates, subjects and assessment components." />
              <QuickLink to="/resources" title="Collect resources" detail="Keep books, notes, videos and links in one place." />\n              <QuickLink to="/study-system" title="Run your study system" detail="Review weak topics, revise due work, log mistakes and plan today." />
            </div>
          </Section>
        </>
      )}
    </div>
  );
}

function MetricCard({ icon: Icon, label, value }: { icon: typeof BookOpen; label: string; value: number }) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{label}</CardTitle>
        <Icon className="size-4 text-muted-foreground" aria-hidden />
      </CardHeader>
      <CardContent>
        <p className="text-3xl font-semibold tabular-nums">{value}</p>
        <p className="mt-1 text-xs text-muted-foreground">Saved on this device</p>
      </CardContent>
    </Card>
  );
}

function QuickLink({ to, title, detail }: { to: "/syllabus" | "/examinations" | "/resources" | "/study-system"; title: string; detail: string }) {
  return (
    <Link to={to} className="group rounded-lg border border-border p-4 transition-colors hover:bg-muted/50">
      <span className="flex items-center justify-between gap-2 text-sm font-semibold">
        {title}<ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden />
      </span>
      <span className="mt-1 block text-sm text-muted-foreground">{detail}</span>
    </Link>
  );
}
