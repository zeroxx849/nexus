import { Construction } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/app/page";

/** Honest placeholder for a Phase 1 screen whose interface is not finished yet. */
export function UnfinishedScreen({ title, detail }: { title: string; detail: string }) {
  return (
    <>
      <PageHeader title={title} />
      <EmptyState
        icon={Construction}
        title="This screen is not finished yet"
        description={`${detail} Nothing is recorded or shown here until it is built.`}
      />
    </>
  );
}