import { expect, it } from "vitest";

import {
  coveredBlocks,
  holdsLine,
  lineRangeLabel,
  lineRangeOf,
  lineRangeText,
} from "~/features/reader/lib/line-range";

const BLOCKS = [
  { lines: [0, 1] },
  { lines: [2, 5] },
  { lines: [6, 7] },
  { lines: [8, 12] },
] as const;

it("reads a range from its text, an inverted one kept to its first line", () => {
  expect(lineRangeOf("12-30")).toEqual({ from: 12, to: 30 });
  expect(lineRangeOf("12")).toEqual({ from: 12, to: 12 });
  expect(lineRangeOf("30-12")).toEqual({ from: 30, to: 30 });
  expect(lineRangeOf("0")).toBeNull();
  expect(lineRangeOf("a-b")).toBeNull();
  expect(lineRangeOf("")).toBeNull();
});

it("writes a range as the text it reads back", () => {
  expect(lineRangeText({ from: 12, to: 30 })).toBe("12-30");
  expect(lineRangeText({ from: 12, to: 12 })).toBe("12");
  expect(lineRangeOf(lineRangeText({ from: 8, to: 14 }))).toEqual({
    from: 8,
    to: 14,
  });
});

it("labels a range with an en dash, and a single line alone", () => {
  expect(lineRangeLabel({ from: 12, to: 30 })).toBe("Lines 12–30");
  expect(lineRangeLabel({ from: 12, to: 12 })).toBe("Line 12");
});

it("says whether a line is in the range", () => {
  expect(holdsLine({ from: 2, to: 4 }, 2)).toBe(true);
  expect(holdsLine({ from: 2, to: 4 }, 4)).toBe(true);
  expect(holdsLine({ from: 2, to: 4 }, 5)).toBe(false);
  expect(holdsLine(null, 1)).toBe(false);
});

it("finds the blocks whose lines cross the range", () => {
  expect(coveredBlocks(BLOCKS, { from: 4, to: 7 })).toEqual({
    first: 1,
    last: 2,
  });
  expect(coveredBlocks(BLOCKS, { from: 1, to: 1 })).toEqual({
    first: 0,
    last: 0,
  });
  expect(coveredBlocks(BLOCKS, { from: 12, to: 99 })).toEqual({
    first: 3,
    last: 3,
  });
});

it("finds no block for a blank line or a line past the end", () => {
  expect(coveredBlocks(BLOCKS, { from: 2, to: 2 })).toBeNull();
  expect(coveredBlocks(BLOCKS, { from: 40, to: 50 })).toBeNull();
  expect(coveredBlocks([], { from: 1, to: 1 })).toBeNull();
});
