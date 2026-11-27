import { afterEach, expect, it, vi } from "vitest";

import { threadAt } from "~/features/reader/lib/anchor/hit";

const POINT = { x: 10, y: 20 };

afterEach(() => {
  vi.unstubAllGlobals();
});

function rangeOver(text: string): Range {
  const range = document.createRange();
  range.selectNodeContents(document.createTextNode(text));
  return range;
}

it("gives the thread that owns a range under the point", () => {
  const stranger = rangeOver("a search match");
  const quote = rangeOver("the plan");
  const fromPoint = vi.fn(() => [{ ranges: [stranger] }, { ranges: [quote] }]);
  vi.stubGlobal("CSS", { highlights: { highlightsFromPoint: fromPoint } });

  expect(threadAt({ point: POINT, owners: new Map([[quote, "t1"]]) })).toBe(
    "t1",
  );
  expect(fromPoint).toHaveBeenCalledWith(10, 20);
});

it("gives no thread when no owned range is under the point", () => {
  const quote = rangeOver("the plan");
  vi.stubGlobal("CSS", {
    highlights: { highlightsFromPoint: () => [{ ranges: [rangeOver("x")] }] },
  });

  expect(threadAt({ point: POINT, owners: new Map([[quote, "t1"]]) })).toBe(
    null,
  );
});

it("gives no thread where the page cannot tell highlights at a point", () => {
  const quote = rangeOver("the plan");
  const owners = new Map([[quote, "t1"]]);

  vi.stubGlobal("CSS", { highlights: new Map() });
  expect(threadAt({ point: POINT, owners })).toBeNull();

  vi.stubGlobal("CSS", {});
  expect(threadAt({ point: POINT, owners })).toBeNull();
});
