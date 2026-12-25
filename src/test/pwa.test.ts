import { describe, expect, it } from "vitest";
import { classifyOfflineWarmup } from "@/lib/pwa";

describe("offline shell readiness", () => {
  it("reports ready only when every route has been warmed", () => {
    expect(classifyOfflineWarmup(10, 10)).toEqual({ state: "ready", warmed: 10, total: 10 });
    expect(classifyOfflineWarmup(9, 10)).toEqual({ state: "partial", warmed: 9, total: 10 });
  });

  it("clamps invalid warm-up counts to a safe range", () => {
    expect(classifyOfflineWarmup(15, 10)).toEqual({ state: "ready", warmed: 10, total: 10 });
    expect(classifyOfflineWarmup(-2, 10)).toEqual({ state: "partial", warmed: 0, total: 10 });
    expect(classifyOfflineWarmup(0, 0)).toEqual({ state: "ready", warmed: 0, total: 0 });
  });
});
