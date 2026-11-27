import { describe, expect, it } from "vitest";

import {
  countMatches,
  foldQuery,
  foldText,
  matchStarts,
} from "~/features/reader/lib/find/match";

describe("foldText", () => {
  it("folds the case without changing the length", () => {
    expect(foldText("Rate LIMIT")).toBe("rate limit");
    expect(foldText("İstanbul")).toHaveLength("İstanbul".length);
  });

  it("turns each space, tab and no-break space into one space and keeps newlines", () => {
    expect(foldText("a\tb c\nd")).toBe("a b c\nd");
  });
});

describe("foldQuery", () => {
  it("trims the query and collapses its spaces", () => {
    expect(foldQuery("  Rate \t  Limit ")).toBe("rate limit");
  });

  it("is empty for a blank query", () => {
    expect(foldQuery("   ")).toBe("");
  });
});

describe("matchStarts and countMatches", () => {
  const text = foldText("Redis and redis, REDIS\nredis");

  it("finds every non-overlapping match", () => {
    expect(matchStarts(text, "redis")).toEqual([0, 10, 17, 23]);
    expect(countMatches(text, "redis")).toBe(4);
    expect(countMatches("aaaa", "aa")).toBe(2);
  });

  it("never matches across a newline", () => {
    expect(countMatches("redis\nlimit", "redis limit")).toBe(0);
    expect(countMatches("redis\nlimit", "s l")).toBe(0);
  });

  it("matches nothing for an empty query", () => {
    expect(matchStarts(text, "")).toEqual([]);
    expect(countMatches(text, "")).toBe(0);
  });
});
