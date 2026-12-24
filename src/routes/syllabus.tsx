import { createFileRoute } from "@tanstack/react-router";
import { UnfinishedScreen } from "@/features/shell/unfinished";

export const Route = createFileRoute("/syllabus")({
  head: () => ({
    meta: [
      { title: "My Syllabus · Nexus" },
      { name: "description", content: "My Syllabus in Nexus, a local-first academic workspace." },
      { property: "og:title", content: "My Syllabus · Nexus" },
      { property: "og:description", content: "My Syllabus in Nexus, a local-first academic workspace." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

function Page() {
  return <UnfinishedScreen title="My Syllabus" detail="The forms and storage for years, subjects, chapters and topics exist, but this page does not show them yet." />;
}