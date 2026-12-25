import { describe, expect, it } from "vitest";
import { nextRetrievalInterval } from "@/domain/retrieval";

describe("Phase 3 retrieval scheduling", () => {
  it("uses bounded, explainable intervals for each self-rating", () => {
    expect(nextRetrievalInterval("again", 8)).toBe(1);
    expect(nextRetrievalInterval("hard", 5)).toBe(6);
    expect(nextRetrievalInterval("good", 3)).toBe(6);
    expect(nextRetrievalInterval("easy", 2)).toBe(5);
  });

  it("starts at a minimum interval and caps long intervals", () => {
    expect(nextRetrievalInterval("good", 0)).toBe(2);
    expect(nextRetrievalInterval("easy", 3650)).toBe(3650);
  });
});
