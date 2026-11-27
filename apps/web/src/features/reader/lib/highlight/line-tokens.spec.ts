import { describe, expect, it } from "vitest";

import {
  encodeTokens,
  lineTokens,
} from "~/features/reader/lib/highlight/line-tokens";

type LineRecords = ReturnType<
  Parameters<typeof encodeTokens>[0]["lines"]["getLineRecords"]
>;

const TOKENS = Uint32Array.from([3, 5, 11, 11, 13, 6, 4, 11, 0, 15, 2, 3, 3]);

const NAMES = [
  "none",
  "keyword",
  "number",
  "punctuation.special",
  "diff.plus",
  "diff.minus",
  "attribute",
  "string",
];

function packed(...pairs: [end: number, id: number][]): LineRecords {
  return {
    format: "packed24",
    data: Uint32Array.from(pairs.map(([end, id]) => (id << 24) | end)),
  };
}

function wide(pairs: readonly [end: number, id: number][]): LineRecords {
  return { format: "wide32", data: Uint32Array.from(pairs.flat()) };
}

function encoded(language: string, ...records: LineRecords[]) {
  return encodeTokens({
    lines: {
      lineCount: records.length,
      getLineRecords: (line) => records[line] ?? packed(),
    },
    names: NAMES,
    language,
  });
}

describe("lineTokens", () => {
  it("reads the coloured runs of a line, from the end of the run before", () => {
    expect(lineTokens(TOKENS, 0)).toEqual([
      { start: 0, end: 6, ink: "keyword" },
      { start: 11, end: 15, ink: "string" },
    ]);
  });

  it("gives an empty line no run", () => {
    expect(lineTokens(TOKENS, 1)).toEqual([]);
  });

  it("reads the last line up to the end of the records", () => {
    expect(lineTokens(TOKENS, 2)).toEqual([
      { start: 0, end: 3, ink: "number" },
    ]);
  });

  it("gives a line outside the records no run", () => {
    expect(lineTokens(TOKENS, 3)).toEqual([]);
    expect(lineTokens(TOKENS, -1)).toEqual([]);
    expect(lineTokens(new Uint32Array(0), 0)).toEqual([]);
  });
});

describe("encodeTokens", () => {
  it("writes what lineTokens reads back, from packed and wide records", () => {
    const tokens = encoded(
      "typescript",
      packed([6, 1], [7, 0], [9, 2]),
      packed(),
      wide([
        [3, 7],
        [4, 0],
      ]),
    );
    expect(tokens[0]).toBe(3);
    expect(lineTokens(tokens, 0)).toEqual([
      { start: 0, end: 6, ink: "keyword" },
      { start: 7, end: 9, ink: "number" },
    ]);
    expect(lineTokens(tokens, 1)).toEqual([]);
    expect(lineTokens(tokens, 2)).toEqual([
      { start: 0, end: 3, ink: "string" },
    ]);
  });

  it("joins the runs of one ink that follow each other", () => {
    const tokens = encoded("typescript", packed([6, 1], [12, 1], [14, 2]));
    expect(lineTokens(tokens, 0)).toEqual([
      { start: 0, end: 12, ink: "keyword" },
      { start: 12, end: 14, ink: "number" },
    ]);
  });

  it("gives a diff's sign the ink of its line, and its hunk the comment ink", () => {
    const tokens = encoded(
      "diff",
      packed([15, 6]),
      packed([1, 3], [13, 5]),
      packed([1, 3], [13, 4]),
      packed([3, 3], [4, 0]),
    );
    expect(lineTokens(tokens, 0)).toEqual([
      { start: 0, end: 15, ink: "comment" },
    ]);
    expect(lineTokens(tokens, 1)).toEqual([
      { start: 0, end: 13, ink: "removed" },
    ]);
    expect(lineTokens(tokens, 2)).toEqual([
      { start: 0, end: 13, ink: "added" },
    ]);
    expect(lineTokens(tokens, 3)).toEqual([]);
  });

  it("keeps an attribute a property outside a diff", () => {
    const tokens = encoded("tsx", packed([5, 6]));
    expect(lineTokens(tokens, 0)).toEqual([
      { start: 0, end: 5, ink: "property" },
    ]);
  });

  it("writes a minified line of a hundred thousand tokens and more", () => {
    const count = 300_000;
    const pairs: [number, number][] = [];
    for (let index = 0; index < count; index += 1) {
      pairs.push([(index + 1) * 2, index % 2 === 0 ? 1 : 2]);
    }
    const tokens = encoded("javascript", wide(pairs));
    const runs = lineTokens(tokens, 0);
    expect(runs).toHaveLength(count);
    expect(runs.at(-1)).toEqual({
      start: count * 2 - 2,
      end: count * 2,
      ink: "number",
    });
  });
});
