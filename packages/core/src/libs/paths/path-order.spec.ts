import { comparePaths } from "@repo/core/libs/paths/path-order";
import { describe, expect, it } from "vitest";

describe("comparePaths", () => {
  it("puts the paths in the order ripgrep walks a folder, folder by folder", () => {
    expect(
      ["a.ts", "a-c.ts", "B/x", "a/b.ts", "_z", "a"].toSorted(comparePaths),
    ).toEqual(["B/x", "_z", "a", "a/b.ts", "a-c.ts", "a.ts"]);
  });

  it("orders names by code point, as their UTF-8 bytes are", () => {
    expect(
      ["\u{1F600}.md", "Ａ.md", "é.md", "e.md"].toSorted(comparePaths),
    ).toEqual(["e.md", "é.md", "Ａ.md", "\u{1F600}.md"]);
  });
});
