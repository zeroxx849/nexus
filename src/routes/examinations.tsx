import { createFileRoute } from "@tanstack/react-router";
import { UnfinishedScreen } from "@/features/shell/unfinished";

export const Route = createFileRoute("/examinations")({
  head: () => ({
    meta: [
      { title: "Examinations · Nexus" },
      { name: "description", content: "Examinations in Nexus, a local-first academic workspace." },
      { property: "og:title", content: "Examinations · Nexus" },
      { property: "og:description", content: "Examinations in Nexus, a local-first academic workspace." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  return <UnfinishedScreen title="Examinations" detail="Examination storage and countdown calculations exist, but this page is not built." />;
}