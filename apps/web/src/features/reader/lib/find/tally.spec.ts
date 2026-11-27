import { describe, expect, it } from "vitest";

import {
  countAt,
  firstFrom,
  locate,
  tallyOf,
} from "~/features/reader/lib/find/tally";

const TALLY = tallyOf(Uint32Array.of(2, 5, 9), Uint32Array.of(1, 3, 2));

describe("tallyOf", () => {
  it("adds up the matches of every row", () => {
    expect(TALLY.total).toBe(6);
  });
});

describe("locate", () => {
  it("turns an ordinal into a row and an occurrence in it", () => {
    expect(locate(TALLY, 0)).toEqual({ row: 2, occurrence: 0 });
    expect(locate(TALLY, 1)).toEqual({ row: 5, occurrence: 0 });
    expect(locate(TALLY, 3)).toEqual({ row: 5, occurrence: 2 });
    expect(locate(TALLY, 5)).toEqual({ row: 9, occurrence: 1 });
  });
});

describe("firstFrom", () => {
  it("picks the first match at the row, or below it", () => {
    expect(firstFrom(TALLY, 0)).toBe(0);
    expect(firstFrom(TALLY, 5)).toBe(1);
    expect(firstFrom(TALLY, 6)).toBe(4);
  });

  it("starts over when nothing is left below", () => {
    expect(firstFrom(TALLY, 10)).toBe(0);
  });
});

describe("countAt", () => {
  it("reads the count of a row, zero when it has none", () => {
    expect(countAt(TALLY, 5)).toBe(3);
    expect(countAt(TALLY, 4)).toBe(0);
  });
});
