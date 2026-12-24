import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHeader } from "@/components/app/page";
import { PLANNED_MODULES } from "@/features/shell/nav";

export const Route = createFileRoute("/planned/$moduleId")({
  head: () => ({
    meta: [
      { title: "Planned module · Nexus" },
      { name: "description", content: "A Nexus module planned for a later phase." },
      { property: "og:title", content: "Planned module · Nexus" },
      { property: "og:description", content: "A Nexus module planned for a later phase." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PlannedPage,
});

function PlannedPage() {
  const { moduleId } = Route.useParams();
  const module = PLANNED_MODULES.find((m) => m.moduleId === moduleId);
  if (!module) {
    return (
      <>
        <PageHeader title="Module not found" />
        <Link to="/" className="text-sm text-primary underline underline-offset-4">
          Back to Dashboard
        </Link>
      </>
    );
  }
  return (
    <>
      <PageHeader
        title={module.label}
        eyebrow={`Planned for Phase ${module.phase} · not available yet`}
        description={module.summary}
      />
      <div className="max-w-2xl space-y-3 text-sm text-muted-foreground">
        <p>This module has not been built. Nothing is recorded or calculated here.</p>
        <p>{module.dependsOn}</p>
      </div>
    </>
  );
}