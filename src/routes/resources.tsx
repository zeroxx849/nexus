import { createFileRoute } from "@tanstack/react-router";
import { UnfinishedScreen } from "@/features/shell/unfinished";

export const Route = createFileRoute("/resources")({
  head: () => ({
    meta: [
      { title: "Resources · Nexus" },
      { name: "description", content: "Resources in Nexus, a local-first academic workspace." },
      { property: "og:title", content: "Resources · Nexus" },
      { property: "og:description", content: "Resources in Nexus, a local-first academic workspace." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  return <UnfinishedScreen title="Resources" detail="Resource storage exists, but this page is not built." />;
}