import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, BookOpen, CalendarDays, CheckCircle2, ClipboardList, Library, Sparkles, Target } from "lucide-react";
import { useMemo } from "react";
import { Card, CardContent } from "@/components/ui/card";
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
      subjectsRepo.list(), topicsRepo.list(), objectivesRepo.list(), examsRepo.list(), resourcesRepo.list(),
    ]);
    return { subjects, topics, objectives, exams, resources };
  }, []);

  const active = useMemo(() => {
    if (!data.data) return null;
    const live = <T extends { archivedAt?: string | null }>(items: T[]) => items.filter((item) => !item.archivedAt);
    const exams = data.data.exams
      .filter((exam) => exam.startDate >= today)
      .sort((a, b) => a.startDate.localeCompare(b.startDate))
      .slice(0, 4);
    return {
      subjects: live(data.data.subjects).length,
      topics: live(data.data.topics).length,
      objectives: live(data.data.objectives).length,
      resources: live(data.data.resources).length,
      exams,
      total: live(data.data.subjects).length + live(data.data.topics).length + live(data.data.objectives).length + live(data.data.resources).length,
    };
  }, [data.data, today]);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="YOUR ACADEMIC WORKSPACE"
        title="Dashboard"
        description="A considered view of your academic structure, priorities and upcoming assessments."
        actions={<span className="inline-flex h-9 items-center gap-2 rounded-full border border-border bg-card px-3 text-xs text-muted-foreground"><span className="size-1.5 rounded-full bg-success" /> Local workspace</span>}
      />

      <DataState loading={data.loading} error={data.error} />

      {active && (
        <>
          <section className="relative isolate overflow-hidden rounded-[1.6rem] border border-primary/15 bg-primary px-6 py-7 text-primary-foreground shadow-[0_14px_36px_oklch(0.25_0.03_60_/_0.12)] sm:px-9 sm:py-9">
            <div className="pointer-events-none absolute -right-12 -top-24 -z-10 size-72 rounded-full border border-primary-foreground/10" />
            <div className="pointer-events-none absolute -right-2 -top-14 -z-10 size-52 rounded-full border border-primary-foreground/10" />
            <div className="max-w-2xl">
              <p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-primary-foreground/65"><Sparkles className="size-3.5" /> Understand. Plan. Execute. Improve.</p>
              <h2 className="mt-4 text-2xl font-semibold leading-tight tracking-[-0.04em] sm:text-3xl">Make your learning<br className="hidden sm:block" /> intentional.</h2>
              <p className="mt-3 max-w-lg text-[13px] leading-6 text-primary-foreground/75">Nexus brings your syllabus, evidence of learning and study decisions into one calm, private workspace.</p>
              <div className="mt-6 flex flex-wrap gap-2">
                <Link to="/syllabus" className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary-foreground px-4 text-[13px] font-semibold text-primary transition-opacity hover:opacity-90">Explore your syllabus <ArrowRight className="size-4" /></Link>
                <Link to="/study-system" className="inline-flex h-10 items-center gap-2 rounded-xl border border-primary-foreground/25 px-4 text-[13px] font-medium text-primary-foreground transition-colors hover:bg-primary-foreground/10">Open study system</Link>
              </div>
            </div>
          </section>

          <section className="space-y-3">
            <div className="flex items-end justify-between gap-3">
              <div><p className="text-[9px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">AT A GLANCE</p><h2 className="mt-1 text-base font-semibold tracking-tight">Your academic structure</h2></div>
              <p className="text-[11px] text-muted-foreground">Saved on this device</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <MetricCard icon={BookOpen} label="Subjects" value={active.subjects} detail="Organised courses" />
              <MetricCard icon={Target} label="Topics" value={active.topics} detail="Across your syllabus" />
              <MetricCard icon={ClipboardList} label="Learning objectives" value={active.objectives} detail="What you need to learn" />
              <MetricCard icon={Library} label="Resources" value={active.resources} detail="Your study materials" />
            </div>
          </section>

          <div className="grid gap-5 xl:grid-cols-[1.15fr_0.85fr]">
            <Section
              title="Upcoming examinations"
              description="Your next scheduled assessments."
              actions={<Link to="/examinations" className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">View schedule <ArrowRight className="size-3.5" /></Link>}
            >
              {active.exams.length ? (
                <div className="divide-y divide-border/80">
                  {active.exams.map((exam, index) => {
                    const days = Math.round((new Date(exam.startDate + "T00:00:00Z").getTime() - new Date(today + "T00:00:00Z").getTime()) / 86400000);
                    return (
                      <div key={exam.id} className="flex items-center gap-4 py-3.5 first:pt-0 last:pb-0">
                        <div className="flex size-11 shrink-0 flex-col items-center justify-center rounded-xl border border-border bg-muted/35">
                          <span className="text-[9px] font-semibold uppercase text-muted-foreground">{formatDate(exam.startDate).split(" ")[1]?.slice(0, 3) ?? ""}</span>
                          <span className="text-base font-semibold leading-none tabular-nums">{formatDate(exam.startDate).split(" ")[0]}</span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] font-semibold">{exam.title}</p>
                          <p className="mt-1 truncate text-xs capitalize text-muted-foreground">{exam.kind.replaceAll("_", " ")}</p>
                        </div>
                        <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-[10px] font-medium tabular-nums text-muted-foreground">{days === 0 ? "Today" : days === 1 ? "Tomorrow" : `${days} days`}</span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <EmptyState icon={CalendarDays} title="Your calendar is clear" description="Add an examination to see upcoming dates and countdowns here." action={<Link to="/examinations" className="text-xs font-semibold text-primary hover:underline">Add examination</Link>} />
              )}
            </Section>

            <Section title="Build your Academic Brain" description="Start with accurate structure. Add detail as your syllabus becomes clearer.">
              <div className="space-y-2">
                <QuickLink to="/syllabus" icon={BookOpen} title="Organise your syllabus" detail="Years, subjects, chapters and objectives." />
                <QuickLink to="/examinations" icon={CalendarDays} title="Plan assessments" detail="Dates, subjects and components." />
                <QuickLink to="/resources" icon={Library} title="Collect study resources" detail="Books, notes, videos and references." />
                <QuickLink to="/learning-intelligence" icon={Target} title="Record learning evidence" detail="Track what you can demonstrate." />
              </div>
            </Section>
          </div>

          {active.total === 0 && (
            <div className="flex flex-col gap-3 rounded-2xl border border-accent/70 bg-accent/25 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3"><CheckCircle2 className="mt-0.5 size-5 shrink-0 text-primary" /><div><p className="text-sm font-semibold">Your workspace is ready</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Nothing has been pre-filled. Begin with your academic level and build your own structure.</p></div></div>
              <Link to="/syllabus" className="inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-3 text-xs font-semibold text-primary-foreground">Set up syllabus <ArrowRight className="size-3.5" /></Link>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function MetricCard({ icon: Icon, label, value, detail }: { icon: typeof BookOpen; label: string; value: number; detail: string }) {
  return (
    <Card className="rounded-2xl border-border/90 bg-card shadow-none transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_8px_24px_oklch(0.3_0.02_60_/_0.06)]">
      <CardContent className="p-5">
        <div className="flex items-center justify-between gap-3">
          <span className="text-[11px] font-medium text-muted-foreground">{label}</span>
          <span className="flex size-9 items-center justify-center rounded-xl bg-muted text-primary"><Icon className="size-4" aria-hidden /></span>
        </div>
        <p className="mt-4 text-[2rem] font-semibold leading-none tracking-[-0.045em] tabular-nums">{value}</p>
        <p className="mt-2 text-[11px] text-muted-foreground">{detail}</p>
      </CardContent>
    </Card>
  );
}

function QuickLink({ to, icon: Icon, title, detail }: { to: "/syllabus" | "/examinations" | "/resources" | "/learning-intelligence"; icon: typeof BookOpen; title: string; detail: string }) {
  return (
    <Link to={to} className="group flex items-center gap-3 rounded-xl border border-transparent p-3 transition-all hover:border-border hover:bg-muted/40">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-border bg-card text-muted-foreground transition-colors group-hover:text-primary"><Icon className="size-4" aria-hidden /></span>
      <span className="min-w-0 flex-1"><span className="block text-[12px] font-semibold">{title}</span><span className="mt-0.5 block text-[11px] leading-5 text-muted-foreground">{detail}</span></span>
      <ArrowRight className="size-4 shrink-0 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden />
    </Link>
  );
}
