import { Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { saveOutline } from "@/data/repository";
import { groupOutline, parseSyllabusText, type OutlineItem } from "@/domain/syllabus-parse";

const MAX_TEXT_FILE_BYTES = 1024 * 1024;

export function ImportOutlineDialog({
  subjectId,
  subjectName,
  onClose,
}: {
  subjectId: string;
  subjectName: string;
  onClose: () => void;
}) {
  const [text, setText] = useState("");
  const [items, setItems] = useState<(OutlineItem & { key: number })[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const readFile = async (file: File | undefined) => {
    setError(null);
    if (!file) return;
    const isText = file.type.startsWith("text/") || /\.(txt|md|text)$/i.test(file.name);
    if (!isText) {
      setError("Only plain text files (.txt, .md) can be read. For a PDF or photo, copy the text and paste it here.");
      return;
    }
    if (file.size > MAX_TEXT_FILE_BYTES) {
      setError("That file is larger than 1 MB. Paste the syllabus section you need instead.");
      return;
    }
    try {
      setText(await file.text());
    } catch {
      setError("The file could not be read.");
    }
  };

  const extract = () => {
    const parsed = parseSyllabusText(text);
    if (parsed.length === 0) {
      setError("No lines to import. Paste or type the syllabus text first.");
      return;
    }
    setError(null);
    setItems(parsed.map((item, key) => ({ ...item, key })));
  };

  const update = (key: number, patch: Partial<OutlineItem>) =>
    setItems((prev) => prev?.map((i) => (i.key === key ? { ...i, ...patch } : i)) ?? null);

  const groups = items ? groupOutline(items) : [];
  const topicCount = groups.reduce((sum, g) => sum + g.topics.length, 0);

  const save = async () => {
    if (!items) return;
    setBusy(true);
    setError(null);
    try {
      const result = await saveOutline(subjectId, items);
      toast.success(`Added ${result.chapters} chapters and ${result.topics} topics to ${subjectName}`);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? `Could not save: ${err.message}` : "Could not save.");
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {items ? "Review outline before saving" : `Import syllabus text into ${subjectName}`}
          </DialogTitle>
          <DialogDescription>
            {items
              ? "Nothing is saved yet. Correct any line that was classified wrongly, then save."
              : "Paste the syllabus or choose a plain text file. Lines are sorted into chapters and topics by simple rules; you review the result before it is saved. Reading PDFs or photos (OCR) is not available."}
          </DialogDescription>
        </DialogHeader>

        {items === null ? (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="outline-text">Syllabus text</Label>
              <Textarea
                id="outline-text"
                lang="mul"
                rows={12}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={"Unit 1: Mechanics\n1.1 Physical quantities\n1.2 Vectors\nUnit 2: Heat and thermodynamics\n- Thermal expansion"}
                className="font-mono text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="outline-file">Or read a text file (.txt, .md)</Label>
              <Input
                id="outline-file"
                type="file"
                accept=".txt,.md,.text,text/plain,text/markdown"
                onChange={(e) => void readFile(e.target.files?.[0])}
              />
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground" role="status">
              {groups.length} chapters and {topicCount} topics will be added.
            </p>
            <ul className="space-y-1.5">
              {items.map((item, index) => (
                <li
                  key={item.key}
                  className={`flex items-center gap-2 ${item.kind === "topic" ? "pl-5" : ""}`}
                >
                  <Button
                    type="button"
                    variant={item.kind === "chapter" ? "secondary" : "outline"}
                    size="sm"
                    className="w-20 shrink-0"
                    aria-label={`Line ${index + 1} is a ${item.kind}. Switch to ${item.kind === "chapter" ? "topic" : "chapter"}`}
                    onClick={() =>
                      update(item.key, { kind: item.kind === "chapter" ? "topic" : "chapter" })
                    }
                  >
                    {item.kind === "chapter" ? "Chapter" : "Topic"}
                  </Button>
                  <Input
                    lang="mul"
                    aria-label={`Title for line ${index + 1}`}
                    value={item.title}
                    onChange={(e) => update(item.key, { title: e.target.value })}
                    className={item.kind === "chapter" ? "font-medium" : ""}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Remove line ${index + 1}`}
                    onClick={() =>
                      setItems((prev) => prev?.filter((i) => i.key !== item.key) ?? null)
                    }
                  >
                    <Trash2 aria-hidden />
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}

        <DialogFooter>
          {items === null ? (
            <>
              <Button type="button" variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <Button type="button" onClick={extract}>
                Extract outline
              </Button>
            </>
          ) : (
            <>
              <Button type="button" variant="outline" disabled={busy} onClick={() => setItems(null)}>
                Back to text
              </Button>
              <Button type="button" disabled={busy || groups.length === 0} onClick={() => void save()}>
                {busy ? "Saving…" : "Save to syllabus"}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}