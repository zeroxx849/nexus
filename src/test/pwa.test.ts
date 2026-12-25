import { describe, expect, it } from "vitest";
import { classifyOfflineWarmup, isPreviewHost } from "@/lib/pwa";
import { NAVIGATION_CACHE_NAME } from "@/lib/pwa-constants";

describe("offline shell readiness", () => {
  it("uses a dedicated shared navigation cache for Workbox and warm-up", () => {
    expect(NAVIGATION_CACHE_NAME).toBe("nexus-navigation-cache");
  });

  it("reports ready only when every route has been warmed", () => {
    expect(classifyOfflineWarmup(10, 10)).toEqual({ state: "ready", warmed: 10, total: 10 });
    expect(classifyOfflineWarmup(9, 10)).toEqual({ state: "partial", warmed: 9, total: 10 });
  });

  it("disables worker registration on generated Nexus Vercel preview hosts", () => {
    expect(isPreviewHost("nexus-7j99ifkob-noctivagus.vercel.app")).toBe(true);
    expect(isPreviewHost("nexus-git-nexus-phase5-noctivagus.vercel.app")).toBe(true);
    expect(isPreviewHost("nexus-noctivagus.vercel.app")).toBe(false);
    expect(isPreviewHost("nexus.example.com")).toBe(false);
  });

  it("clamps invalid warm-up counts to a safe range", () => {
    expect(classifyOfflineWarmup(15, 10)).toEqual({ state: "ready", warmed: 10, total: 10 });
    expect(classifyOfflineWarmup(-2, 10)).toEqual({ state: "partial", warmed: 0, total: 10 });
    expect(classifyOfflineWarmup(0, 0)).toEqual({ state: "ready", warmed: 0, total: 0 });
  });
});
