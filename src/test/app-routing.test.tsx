import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";
import { WARM_PATHS } from "@/lib/pwa";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it("matches a page for / instead of falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/");

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });
  it("registers the Phase 3 active learning workspace", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    const matches = router.matchRoutes("/advanced-learning");
    expect(matches.at(-1)?.routeId).toBe("/advanced-learning");
  });
  it("registers the Phase 3 exam and progress workspace", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    const matches = router.matchRoutes("/academic-insights");
    expect(matches.at(-1)?.routeId).toBe("/academic-insights");
  });
  it("prewarms both Phase 3 workspaces for offline navigation", () => {
    expect(WARM_PATHS).toContain("/advanced-learning");
    expect(WARM_PATHS).toContain("/academic-insights");
  });
  it("registers and prewarms the Phase 4 Intelligence Exchange route", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    expect(router.matchRoutes("/intelligence-exchange").at(-1)?.routeId).toBe("/intelligence-exchange");
    expect(WARM_PATHS).toContain("/intelligence-exchange");
  });
  it("keeps the offline warm-path list unique and covers every core workspace", () => {
    expect(new Set(WARM_PATHS).size).toBe(WARM_PATHS.length);
    expect(WARM_PATHS).toEqual(expect.arrayContaining([
      "/", "/syllabus", "/examinations", "/resources", "/settings",
      "/learning-intelligence", "/study-system", "/advanced-learning",
      "/academic-insights", "/intelligence-exchange",
    ]));
  });
  it("registers the integrated Phase 2 study system route", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    const matches = router.matchRoutes("/study-system");
    expect(matches.at(-1)?.routeId).toBe("/study-system");
  });
});