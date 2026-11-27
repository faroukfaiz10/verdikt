import { describe, expect, it } from "vitest";

import { colouringOf } from "~/features/reader/lib/engine/colouring";

const PART = { fingerprint: "plan@1", target: { kind: "source" } } as const;

describe("colouringOf", () => {
  it("keys a colouring by the engine's name of its language", () => {
    const short = colouringOf({ ...PART, language: "ts" });
    const long = colouringOf({ ...PART, language: "typescript" });
    expect(short).toEqual({
      key: "plan@1\nsource\ntypescript",
      language: "typescript",
    });
    expect(long).toEqual(short);
  });

  it("keys each part of a document apart", () => {
    const keys = [
      { kind: "source" },
      { kind: "block", index: 3 },
      { kind: "block", index: 4 },
      { kind: "diff", index: 3, side: "before" },
      { kind: "diff", index: 3, side: "after" },
    ] as const;
    const named = keys.map(
      (target) =>
        colouringOf({ ...PART, target, language: "typescript" })?.key ?? null,
    );
    expect(new Set(named).size).toBe(keys.length);
    expect(named).toContain("plan@1\ndiff:3:before\ntypescript");
    expect(
      colouringOf({ ...PART, fingerprint: "plan@2", language: "ts" })?.key,
    ).not.toBe(named[0]);
  });

  it("gives nothing for a language the reader does not know", () => {
    expect(colouringOf({ ...PART, language: "text" })).toBeNull();
    expect(colouringOf({ ...PART, language: "brainfuck" })).toBeNull();
  });
});
