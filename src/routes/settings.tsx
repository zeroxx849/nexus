import { createFileRoute } from "@tanstack/react-router";
import { UnfinishedScreen } from "@/features/shell/unfinished";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "Settings · Nexus" },
      { name: "description", content: "Settings in Nexus, a local-first academic workspace." },
      { property: "og:title", content: "Settings · Nexus" },
      { property: "og:description", content: "Settings in Nexus, a local-first academic workspace." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  return <UnfinishedScreen title="Settings" detail="Settings storage and backup logic exist, but this page is not built." />;
}