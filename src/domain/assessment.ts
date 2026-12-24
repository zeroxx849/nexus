/** Deterministic calculations over an examination's assessment components. */
import type { AssessmentComponent } from "./schemas";

export interface AssessmentSummary {
  count: number;
  totalMaxMarks: number;
  /** Sum of component pass marks; null unless every component defines one. */
  totalPassMarks: number | null;
  /** Sum of weights; null when no component has a weight. */
  weightTotal: number | null;
  issues: string[];
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export function summarizeComponents(
  components: Pick<AssessmentComponent, "maxMarks" | "passMarks" | "weightPercent">[],
): AssessmentSummary {
  const issues: string[] = [];
  const totalMaxMarks = round2(components.reduce((sum, c) => sum + c.maxMarks, 0));
  const allHavePass = components.length > 0 && components.every((c) => c.passMarks !== null);
  const totalPassMarks = allHavePass
    ? round2(components.reduce((sum, c) => sum + (c.passMarks ?? 0), 0))
    : null;

  const weighted = components.filter((c) => c.weightPercent !== null);
  let weightTotal: number | null = null;
  if (weighted.length > 0) {
    weightTotal = round2(weighted.reduce((sum, c) => sum + (c.weightPercent ?? 0), 0));
    if (weighted.length < components.length) {
      issues.push("Some components have a weight and others do not.");
    } else if (Math.abs(weightTotal - 100) > 0.01) {
      issues.push(`Weights add up to ${weightTotal}%, not 100%.`);
    }
  }
  return { count: components.length, totalMaxMarks, totalPassMarks, weightTotal, issues };
}

/** Marks needed to reach `passPercentage` of `totalMaxMarks`. */
export function marksNeededToPass(totalMaxMarks: number, passPercentage: number | null): number | null {
  if (passPercentage === null || totalMaxMarks <= 0) return null;
  return round2((totalMaxMarks * passPercentage) / 100);
}