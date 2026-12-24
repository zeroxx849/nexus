import { createFileRoute } from "@tanstack/react-router";
import { UnfinishedScreen } from "@/features/shell/unfinished";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Dashboard · Nexus" },
      { name: "description", content: "Dashboard in Nexus, a local-first academic workspace." },
      { property: "og:title", content: "Dashboard · Nexus" },
      { property: "og:description", content: "Dashboard in Nexus, a local-first academic workspace." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  return <UnfinishedScreen title="Dashboard" detail="The storage layer, data models and backup logic exist, but the dashboard is not built." />;
}