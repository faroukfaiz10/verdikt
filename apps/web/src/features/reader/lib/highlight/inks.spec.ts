import { tokenNames } from "@pierre/highlights";
import { describe, expect, it } from "vitest";

import { inkAt, inkIdOf } from "~/features/reader/lib/highlight/inks";

function inkOf(name: string, language?: string) {
  return inkAt(inkIdOf(name, language));
}

describe("inkOf", () => {
  it.each([
    ["comment", "comment"],
    ["comment.doc", "comment"],
    ["string", "string"],
    ["string.escape", "string"],
    ["text.literal", "string"],
    ["number", "number"],
    ["boolean", "number"],
    ["constant.builtin", "number"],
    ["punctuation.list_marker", "number"],
    ["keyword", "keyword"],
    ["keyword.declaration", "keyword"],
    ["keyword.jsdoc", "keyword"],
    ["title", "keyword"],
    ["preproc", "keyword"],
    ["function", "function"],
    ["function.method", "function"],
    ["constructor", "function"],
    ["type", "type"],
    ["type.builtin", "type"],
    ["namespace", "type"],
    ["enum", "type"],
    ["property", "property"],
    ["property.json_key", "property"],
    ["attribute", "property"],
    ["attribute.jsx", "property"],
    ["tag", "tag"],
    ["tag.component.jsx", "tag"],
    ["selector.class", "tag"],
    ["diff.plus", "added"],
    ["diff.minus", "removed"],
    ["punctuation.markup", "comment"],
  ])("gives %s the %s ink", (name, ink) => {
    expect(inkOf(name)).toBe(ink);
  });

  it.each([
    "none",
    "background",
    "foreground",
    "variable",
    "variable.parameter",
    "punctuation",
    "punctuation.bracket",
    "punctuation.delimiter",
    "punctuation.special",
    "operator",
    "emphasis.strong",
    "link_text",
    "titles",
    "",
  ])("leaves %s without ink", (name) => {
    expect(inkOf(name)).toBeNull();
  });

  it("reads a diff's hunk header as a comment, and only in a diff", () => {
    expect(inkOf("attribute", "diff")).toBe("comment");
    expect(inkIdOf("attribute", "diff")).toBe(inkIdOf("comment"));
    expect(inkOf("attribute", "tsx")).toBe("property");
    expect(inkOf("diff.plus", "diff")).toBe("added");
  });

  it("knows every type the engine names, with an ink or none", () => {
    const inks = new Set(tokenNames.map((name) => inkOf(name)));
    expect(tokenNames).toHaveLength(73);
    expect(inks).toEqual(
      new Set([
        "added",
        "comment",
        "function",
        "keyword",
        "number",
        "property",
        "removed",
        "string",
        "tag",
        "type",
        null,
      ]),
    );
  });
});

describe("ink ids", () => {
  it("gives each ink a number the page reads back, and 0 to none", () => {
    expect(inkIdOf("none")).toBe(0);
    expect(inkAt(0)).toBeNull();
    const ids = new Map<string | null, Set<number>>();
    for (const name of tokenNames) {
      const id = inkIdOf(name);
      ids.set(inkAt(id), (ids.get(inkAt(id)) ?? new Set()).add(id));
    }
    expect([...ids.values()].every((same) => same.size === 1)).toBe(true);
  });

  it("reads an unknown id as no ink", () => {
    expect(inkAt(99)).toBeNull();
  });
});
