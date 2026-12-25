import type { RetrievalAttemptInput } from "@/domain/schemas";

/**
 * A deliberately simple, explainable interval policy. It is a scheduling aid,
 * not a validated scientific model. Attempts remain the source evidence.
 */
export function nextRetrievalInterval(outcome: RetrievalAttemptInput["outcome"], previousDays: number): number {
  const previous = Math.max(1, Math.min(3650, Math.floor(previousDays || 1)));
  const next = outcome === "again" ? 1
    : outcome === "hard" ? Math.max(1, Math.round(previous * 1.2))
    : outcome === "good" ? Math.max(2, Math.round(previous * 2))
    : Math.max(3, Math.round(previous * 2.5));
  return Math.min(3650, next);
}
