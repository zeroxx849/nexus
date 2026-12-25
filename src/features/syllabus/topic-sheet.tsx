import { Archive, ArchiveRestore, Pencil, Plus, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { nextOrder, objectivesRepo, prerequisitesRepo, ValidationError } from "@/data/repository";
import { prerequisiteProblem } from "@/domain/prerequisites";
import type { DataSet, Topic } from "@/domain/schemas";

function message(err: unknown): string {
  if (err instanceof ValidationError) {
    return Object.values(err.fieldErrors)[0] ?? err.message;
  }
  return err instanceof Error ? err.message : "Something went wrong.";
}

export function TopicSheet({
  topic,
  data,
  onEdit,
  onArchiveToggle,
  onClose,
}: {
  topic: Topic;
  data: DataSet;
  onEdit: () => void;
  onArchiveToggle: () => void;
  onClose: () => void;
}) {
  const [objectiveText, setObjectiveText] = useState("");
  const [objectiveError, setObjectiveError] = useState<string | null>(null);
  const [editingObjectiveId, setEditingObjectiveId] = useState<string | null>(null);
  const [editingObjectiveText, setEditingObjectiveText] = useState("");
  const [requires, setRequires] = useState("");
  const [linkError, setLinkError] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);

  const subjectName = (id: string) => data.subjects.find((s) => s.id === id)?.name ?? "Unknown subject";
  const topicLabel = (id: string) => {
    const t = data.topics.find((x) => x.id === id);
    return t ? `${subjectName(t.subjectId)} › ${t.title}` : "Missing topic";
  };

  const objectives = data.learningObjectives
    .filter((o) => o.topicId === topic.id)
    .sort((a, b) => a.order - b.order);
  const activeObjectives = objectives.filter((o) => o.archivedAt === null);
  const archivedObjectives = objectives.filter((o) => o.archivedAt !== null);
  const links = data.prerequisiteLinks.filter((l) => l.topicId === topic.id);
  const requiredBy = data.prerequisiteLinks.filter((l) => l.requiresTopicId === topic.id);
  const resources = data.resources.filter((r) => r.topicId === topic.id && r.archivedAt === null);
  const candidates = data.topics
    .filter(
      (t) =>
        t.archivedAt === null &&
        prerequisiteProblem(data.prerequisiteLinks, topic.id, t.id) === null,
    )
    .map((t) => ({ id: t.id, label: topicLabel(t.id) }))
    .sort((a, b) => a.label.localeCompare(b.label));

  const addObjective = async (event: FormEvent) => {
    event.preventDefault();
    setObjectiveError(null);
    try {
      await objectivesRepo.create({
        subjectId: topic.subjectId,
        topicId: topic.id,
        text: objectiveText,
        order: nextOrder(objectives),
      });
      setObjectiveText("");
    } catch (err) {
      setObjectiveError(message(err));
    }
  };

  const saveObjective = async (objectiveId: string) => {
    setObjectiveError(null);
    const objective = objectives.find((item) => item.id === objectiveId);
    if (!objective) return;
    try {
      await objectivesRepo.update(objective.id, {
        subjectId: topic.subjectId,
        topicId: topic.id,
        text: editingObjectiveText,
        order: objective.order,
      });
      setEditingObjectiveId(null);
      setEditingObjectiveText("");
    } catch (err) {
      setObjectiveError(message(err));
    }
  };

  const addLink = async () => {
    setLinkError(null);
    if (!requires) {
      setLinkError("Choose a topic first.");
      return;
    }
    try {
      await prerequisitesRepo.create({ topicId: topic.id, requiresTopicId: requires, note: "" });
      setRequires("");
    } catch (err) {
      setLinkError(message(err));
    }
  };

  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right" className="w-full gap-0 overflow-y-auto p-0 sm:max-w-lg">
        <SheetHeader className="border-b border-border p-4 pr-12 text-left">
          <SheetTitle lang="mul" className="[overflow-wrap:anywhere]">
            {topic.title}
          </SheetTitle>
          <SheetDescription>
            Topic in {subjectName(topic.subjectId)}
            {topic.archivedAt !== null && " · Archived"}
          </SheetDescription>
          <div className="flex flex-wrap gap-2 pt-1">
            <Button variant="outline" size="sm" onClick={onEdit}>
              <Pencil aria-hidden /> Edit topic
            </Button>
            <Button variant="outline" size="sm" onClick={onArchiveToggle}>
              {topic.archivedAt === null ? (
                <>
                  <Archive aria-hidden /> Archive
                </>
              ) : (
                <>
                  <ArchiveRestore aria-hidden /> Restore
                </>
              )}
            </Button>
          </div>
        </SheetHeader>

        <div className="space-y-6 p-4">
          <section aria-labelledby="topic-notes">
            <h3 id="topic-notes" className="text-sm font-semibold">
              Notes
            </h3>
            {topic.notes.trim() ? (
              <p lang="mul" className="mt-1.5 whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">
                {topic.notes}
              </p>
            ) : (
              <p className="mt-1.5 text-sm text-muted-foreground">No notes yet. Use Edit topic to add some.</p>
            )}
          </section>

          <section aria-labelledby="topic-objectives">
            <h3 id="topic-objectives" className="text-sm font-semibold">
              Learning objectives
            </h3>
            {activeObjectives.length === 0 ? (
              <p className="mt-1.5 text-sm text-muted-foreground">
                None yet. Add what you should be able to do after studying this topic.
              </p>
            ) : (
              <ul className="mt-2 divide-y divide-border rounded-md border border-border">
                {activeObjectives.map((o) => (
                  <li key={o.id} className="flex flex-col gap-2 px-3 py-2.5 text-sm">
                    {editingObjectiveId === o.id ? (
                      <div className="space-y-2">
                        <Input lang="mul" value={editingObjectiveText} onChange={(event) => setEditingObjectiveText(event.target.value)} aria-label="Edit learning objective" />
                        <div className="flex gap-2">
                          <Button size="xs" onClick={() => void saveObjective(o.id)}>Save</Button>
                          <Button size="xs" variant="outline" onClick={() => setEditingObjectiveId(null)}>Cancel</Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start gap-2">
                        <span lang="mul" className="min-w-0 flex-1 [overflow-wrap:anywhere]">{o.text}</span>
                        <Button variant="ghost" size="icon-xs" aria-label={`Edit objective: ${o.text}`} onClick={() => { setEditingObjectiveId(o.id); setEditingObjectiveText(o.text); }}>
                          <Pencil aria-hidden />
                        </Button>
                        <Button variant="ghost" size="icon-xs" aria-label={`Archive objective: ${o.text}`} onClick={() => void objectivesRepo.setArchived(o.id, true)}>
                          <Archive aria-hidden />
                        </Button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <form onSubmit={(e) => void addObjective(e)} className="mt-2 space-y-1.5">
              <Label htmlFor="new-objective" className="sr-only">
                New learning objective
              </Label>
              <div className="flex gap-2">
                <Input
                  id="new-objective"
                  lang="mul"
                  value={objectiveText}
                  onChange={(e) => setObjectiveText(e.target.value)}
                  placeholder="State and apply Newton’s second law"
                />
                <Button type="submit" variant="secondary">
                  <Plus aria-hidden /> Add
                </Button>
              </div>
              {objectiveError && (
                <p role="alert" className="text-xs text-destructive">
                  {objectiveError}
                </p>
              )}
            </form>
            {archivedObjectives.length > 0 && (
              <div className="mt-2">
                <Button variant="link" size="sm" className="h-auto p-0" onClick={() => setShowArchived((s) => !s)}>
                  {showArchived ? "Hide" : "Show"} {archivedObjectives.length} archived
                </Button>
                {showArchived && (
                  <ul className="mt-1.5 space-y-1">
                    {archivedObjectives.map((o) => (
                      <li key={o.id} className="flex items-start gap-2 text-sm text-muted-foreground">
                        <span lang="mul" className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                          {o.text}
                        </span>
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={() => void objectivesRepo.setArchived(o.id, false)}
                        >
                          Restore
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </section>

          <section aria-labelledby="topic-prereqs">
            <h3 id="topic-prereqs" className="text-sm font-semibold">
              Prerequisites
            </h3>
            <p className="mt-0.5 text-xs text-muted-foreground">Topics to understand before this one.</p>
            {links.length > 0 && (
              <ul className="mt-2 divide-y divide-border rounded-md border border-border">
                {links.map((l) => (
                  <li key={l.id} className="flex items-center gap-2 px-3 py-2 text-sm">
                    <span lang="mul" className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                      {topicLabel(l.requiresTopicId)}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`Remove prerequisite ${topicLabel(l.requiresTopicId)}`}
                      onClick={() => void prerequisitesRepo.remove(l.id)}
                    >
                      <X aria-hidden />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            {candidates.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">
                {links.length === 0
                  ? "Add more topics to link prerequisites."
                  : "No other topics can be added as a prerequisite."}
              </p>
            ) : (
              <div className="mt-2 space-y-1.5">
                <Label htmlFor="new-prereq" className="sr-only">
                  Add a prerequisite topic
                </Label>
                <div className="flex gap-2">
                  <Select value={requires} onValueChange={setRequires}>
                    <SelectTrigger id="new-prereq" className="min-w-0 flex-1">
                      <SelectValue placeholder="Choose a topic…" />
                    </SelectTrigger>
                    <SelectContent>
                      {candidates.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button type="button" variant="secondary" onClick={() => void addLink()}>
                    <Plus aria-hidden /> Add
                  </Button>
                </div>
                {linkError && (
                  <p role="alert" className="text-xs text-destructive">
                    {linkError}
                  </p>
                )}
              </div>
            )}
            {requiredBy.length > 0 && (
              <p className="mt-3 text-xs text-muted-foreground">
                Needed for: {requiredBy.map((l) => topicLabel(l.topicId)).join("; ")}
              </p>
            )}
          </section>

          {resources.length > 0 && (
            <section aria-labelledby="topic-resources">
              <h3 id="topic-resources" className="text-sm font-semibold">
                Resources
              </h3>
              <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm">
                {resources.map((r) => (
                  <li key={r.id} lang="mul">
                    {r.title}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}