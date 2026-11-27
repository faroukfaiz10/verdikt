import { expect, it } from "vitest";

import { createSlugger } from "~/features/reader/lib/markdown/slugger";

it("writes an anchor the way the mockup does, a duplicate numbered from 2", () => {
  const slugger = createSlugger();
  expect(
    [
      "Rollout starts in shadow mode",
      "src/api/public/router.ts",
      "**Phase 1** counts, _rejects_ ~~now~~",
      "Rollout starts in shadow mode",
      "Rollout starts in shadow mode",
      "!!!",
    ].map((text) => slugger.slug(text)),
  ).toEqual([
    "rollout-starts-in-shadow-mode",
    "src-api-public-router-ts",
    "phase-1-counts-rejects-now",
    "rollout-starts-in-shadow-mode-2",
    "rollout-starts-in-shadow-mode-3",
    "section",
  ]);
});

it("starts each document from no anchor", () => {
  expect(createSlugger().slug("Plan")).toBe("plan");
  expect(createSlugger().slug("Plan")).toBe("plan");
});
