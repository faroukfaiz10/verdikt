import { describe, expect, it } from "vitest";

import {
  decodeStack,
  type BundleEntry,
  type MapsBundle,
} from "./stack-decode.js";

const COMMIT = "abcdef1234567890abcdef1234567890abcdef12";
const BUILD = "00112233aabbccdd";

function entry(code: string, source: string): BundleEntry {
  return {
    code,
    map: {
      version: 3,
      file: "bundle",
      names: [],
      sources: [source],
      sourcesContent: [],
      sourceRoot: "",
      mappings: "AAAA,KAAK",
    },
  };
}

function bundle(entries: Record<string, BundleEntry>): MapsBundle {
  return {
    commit: COMMIT,
    dirty: false,
    version: "1.0.0",
    buildId: BUILD,
    entries: new Map(Object.entries(entries)),
  };
}

const CODE = "throw new Error()";
const HOST = entry(CODE, "../../packages/host/src/entry.ts");
const MAIN = entry(CODE, "../src/main/main.ts");
const BOTH = bundle({ "host/main.mjs": HOST, "main/main.mjs": MAIN });

describe("decoding a stack", () => {
  it("tells the host's main.mjs from the app's by the folder in the frame", () => {
    const result = decodeStack(
      [
        "at a (file:///x/app.asar/dist/host/main.mjs:1:1)",
        "at b (file:///x/app.asar/dist/main/main.mjs:1:6)",
      ].join("\n"),
      BOTH,
    );

    expect(result.mismatches).toEqual([]);
    expect(result.text).toContain(
      "packages/host/src/entry.ts:1:1 [host/main.mjs]",
    );
    expect(result.text).toContain("src/main/main.ts:1:6 [main/main.mjs]");
  });

  it("shows both readings when a frame gives only the file name", () => {
    const result = decodeStack("at a (main.mjs:1:1)", BOTH);

    expect(result.text).toContain("AMBIGUOUS");
    expect(result.text).toContain("[host/main.mjs]");
    expect(result.text).toContain("[main/main.mjs]");
    expect(result.notes.join()).toContain("gives no folder");
  });

  it("settles a bare name on the only bundle the position fits", () => {
    const result = decodeStack(
      "at a (main.mjs:1:6)",
      bundle({ "host/main.mjs": HOST, "main/main.mjs": entry("x", "x.ts") }),
    );

    expect(result.text).not.toContain("AMBIGUOUS");
    expect(result.text).toContain("[host/main.mjs]");
  });

  it("reads a renderer frame from its own scheme", () => {
    const result = decodeStack(
      "at O (verdikt-app://app/assets/index-1.js:1:1)",
      bundle({ "web/assets/index-1.js": entry(CODE, "../src/App.tsx") }),
    );

    expect(result.text).toContain("src/App.tsx:1:1 [web/assets/index-1.js]");
  });

  it("leaves Node's and the dependencies' frames alone", () => {
    const result = decodeStack(
      [
        "at a (dist/host/main.mjs:1:1)",
        "at b (node:internal/fs/promises:1345:25)",
        "at c (/x/app.asar/dist/host/node_modules/koffi/index.js:1:1)",
      ].join("\n"),
      BOTH,
    );

    expect(result.mismatches).toEqual([]);
    expect(result.text).toContain("node:internal/fs/promises:1345:25");
    expect(result.text).toContain("node_modules/koffi/index.js:1:1");
  });

  describe("says a stack does not match the zip", () => {
    it.each([
      ["a line the bundle does not have", "at a (dist/host/main.mjs:9:1)"],
      ["a column past the end of the line", "at a (dist/host/main.mjs:1:999)"],
      ["a bundle the zip does not hold", "at a (dist/host/other.mjs:1:1)"],
      ["positions on no mapping", "at a (dist/host/main.mjs:1:2)"],
      ["no frame of a bundle", "TypeError: something"],
    ])("for %s", (_case, stack) => {
      expect(decodeStack(stack, BOTH).mismatches).not.toEqual([]);
    });

    it("when its log line names another build, even of the same commit", () => {
      const result = decodeStack(
        `{"msg":"Verdikt starting","commit":"${COMMIT}","buildId":"99"}\nat a (dist/host/main.mjs:1:1)`,
        BOTH,
      );

      expect(result.mismatches.join()).toContain("build 99");
    });

    it("but forgives a single frame off a mapping among good ones", () => {
      const result = decodeStack(
        [
          "at a (dist/host/main.mjs:1:1)",
          "at b (dist/host/main.mjs:1:6)",
          "at c (dist/host/main.mjs:1:2)",
        ].join("\n"),
        BOTH,
      );

      expect(result.mismatches).toEqual([]);
      expect(result.text).toContain("no source for this position");
    });
  });

  it("says nothing proves the build when the text names none", () => {
    const result = decodeStack("at a (dist/host/main.mjs:1:1)", BOTH);

    expect(result.notes.join()).toContain("UNPROVEN");
    expect(result.notes.join()).toContain(BUILD);
  });

  it("accepts its own build in the log line, escaped or not", () => {
    for (const line of [
      `{"buildId":"${BUILD}"}`,
      `{\\"buildId\\":\\"${BUILD}\\"}`,
    ]) {
      const result = decodeStack(
        `${line}\nat a (dist/host/main.mjs:1:1)`,
        BOTH,
      );

      expect(result.mismatches).toEqual([]);
      expect(result.notes.join()).not.toContain("UNPROVEN");
    }
  });

  it("warns that a zip of a modified repo is not all in its commit", () => {
    const result = decodeStack("at a (dist/host/main.mjs:1:1)", {
      ...BOTH,
      dirty: true,
    });

    expect(result.notes.join()).toContain("modified repo");
  });
});
