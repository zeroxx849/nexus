/**
 * Plain-text syllabus outline extraction.
 *
 * This is deterministic line classification, not OCR or AI. It reads pasted text or a
 * .txt/.md file and proposes chapters and topics; the student reviews and corrects the
 * proposal before anything is saved.
 */
export type OutlineKind = "chapter" | "topic";
export interface OutlineItem {
  kind: OutlineKind;
  title: string;
}

const CHAPTER_KEYWORD = /^(unit|chapter|module|part|section|lesson|एकाइ|पाठ)\s*[\d०-९ivxlc]+\s*[:.)\-–—]*\s*/i;
const SUB_NUMBER = /^\d+(\.\d+)+[.)]?\s+/; // 1.1, 2.3.4
const TOP_NUMBER = /^\d+[.)]\s+/; // 1. or 1)
const BULLET = /^([-*•–—▪◦·]|[a-z][.)]|\([a-z0-9]+\))\s+/i;

export function parseSyllabusText(input: string): OutlineItem[] {
  const items: OutlineItem[] = [];
  let hasChapter = false;
  for (const rawLine of input.split(/\r?\n/)) {
    const indented = /^(\t| {2,})/.test(rawLine);
    const line = rawLine.trim();
    if (line.length === 0) continue;

    let kind: OutlineKind;
    let title = line;
    const keyword = CHAPTER_KEYWORD.exec(line);
    if (keyword) {
      kind = "chapter";
      const rest = line.slice(keyword[0].length).trim();
      title = rest.length > 0 ? rest : line;
    } else if (SUB_NUMBER.test(line)) {
      kind = "topic";
      title = line.replace(SUB_NUMBER, "");
    } else if (BULLET.test(line)) {
      kind = "topic";
      title = line.replace(BULLET, "");
    } else if (TOP_NUMBER.test(line)) {
      kind = indented ? "topic" : "chapter";
      title = line.replace(TOP_NUMBER, "");
    } else {
      kind = indented || hasChapter ? "topic" : "chapter";
    }

    title = title.trim().slice(0, 300);
    if (title.length === 0) continue;
    // A topic cannot come before any chapter.
    if (kind === "topic" && !hasChapter) kind = "chapter";
    if (kind === "chapter") hasChapter = true;
    items.push({ kind, title });
  }
  return items;
}

export interface OutlineChapter {
  title: string;
  topics: string[];
}

/** Groups a reviewed outline into chapters. Leading topics get a placeholder chapter. */
export function groupOutline(items: OutlineItem[]): OutlineChapter[] {
  const chapters: OutlineChapter[] = [];
  for (const item of items) {
    const title = item.title.trim();
    if (title.length === 0) continue;
    if (item.kind === "chapter") {
      chapters.push({ title, topics: [] });
    } else {
      let last = chapters.at(-1);
      if (!last) {
        last = { title: "Untitled chapter", topics: [] };
        chapters.push(last);
      }
      last.topics.push(title);
    }
  }
  return chapters;
}