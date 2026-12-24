import type { PrerequisiteLink } from "./schemas";

type Edge = Pick<PrerequisiteLink, "topicId" | "requiresTopicId">;

/**
 * Explains why `topicId requires requiresTopicId` cannot be added, or returns null.
 * A link is rejected when it is a self-link, a duplicate, or would make the
 * prerequisite graph circular.
 */
export function prerequisiteProblem(
  links: Edge[],
  topicId: string,
  requiresTopicId: string,
): string | null {
  if (topicId === requiresTopicId) return "A topic cannot require itself.";
  if (links.some((l) => l.topicId === topicId && l.requiresTopicId === requiresTopicId)) {
    return "This prerequisite is already recorded.";
  }
  // Circular if `requiresTopicId` already depends (directly or not) on `topicId`.
  const requires = new Map<string, string[]>();
  for (const l of links) {
    const list = requires.get(l.topicId) ?? [];
    list.push(l.requiresTopicId);
    requires.set(l.topicId, list);
  }
  const seen = new Set<string>();
  const stack = [requiresTopicId];
  while (stack.length > 0) {
    const current = stack.pop();
    if (current === undefined) break;
    if (current === topicId) return "This would create a circular prerequisite chain.";
    if (seen.has(current)) continue;
    seen.add(current);
    stack.push(...(requires.get(current) ?? []));
  }
  return null;
}