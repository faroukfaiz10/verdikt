import { expect, it } from "vitest";

import { neighboursOf } from "~/features/settings/lib/neighbours";

it("lists the items after one, then those before it from the nearest", () => {
  expect(neighboursOf(["a", "b", "c", "d"], "c")).toEqual(["d", "b", "a"]);
});

it("has no neighbour for the only item", () => {
  expect(neighboursOf(["a"], "a")).toEqual([]);
});
