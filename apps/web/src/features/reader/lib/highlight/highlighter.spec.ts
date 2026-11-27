import type * as Highlights from "@pierre/highlights";
import { describe, expect, it, vi } from "vitest";

import { lineTokens } from "~/features/reader/lib/highlight/line-tokens";

const loads = { count: 0, disposed: 0 };

const SNIPPET = [
  "const answer: number = 42; // the answer",
  "",
  "export function greet(name: string) { return `hi ${name}`; }",
].join("\n");

class BrokenTokenizer {
  public readonly lineCount = 0;

  public constructor() {
    throw new Error("The engine broke");
  }
}

class WideTokenizer {
  public readonly lineCount = 1;

  public getLineRecords() {
    return {
      revision: 1,
      format: "wide32",
      data: Uint32Array.from([6, 19, 7, 58]),
    };
  }

  public dispose(): void {
    loads.disposed += 1;
  }
}

async function freshHighlighter(overrides: Record<string, unknown> = {}) {
  vi.resetModules();
  loads.count = 0;
  loads.disposed = 0;
  vi.doMock("@pierre/highlights", async (importActual) => {
    loads.count += 1;
    const actual = await importActual<typeof Highlights>();
    return { ...actual, ...overrides };
  });
  return import("~/features/reader/lib/highlight/highlighter");
}

function runs(
  tokens: Uint32Array,
  { code, line }: { code: string; line: number },
) {
  const text = code.split("\n")[line] ?? "";
  return lineTokens(tokens, line).map(
    (token) => `${token.ink}:${text.slice(token.start, token.end)}`,
  );
}

describe("tokenize", () => {
  it("colours a TypeScript snippet at the right columns, line by line", async () => {
    const { tokenize } = await freshHighlighter();
    const tokens = await tokenize({ language: "typescript", code: SNIPPET });
    expect(tokens).not.toBeNull();
    if (tokens === null) return;
    expect(tokens[0]).toBe(3);
    expect(runs(tokens, { code: SNIPPET, line: 0 })).toEqual([
      "keyword:const ",
      "type:number ",
      "number:42",
      "comment:// the answer",
    ]);
    expect(runs(tokens, { code: SNIPPET, line: 1 })).toEqual([]);
    expect(runs(tokens, { code: SNIPPET, line: 2 })).toEqual([
      "keyword:export function ",
      "function:greet",
      "type:string",
      "keyword:return ",
      "string:`hi ",
      "string:`",
    ]);
  });

  it("joins the runs of one ink that follow each other", async () => {
    const { tokenize } = await freshHighlighter();
    const code = "export const a = 1;";
    const tokens = await tokenize({ language: "typescript", code });
    if (tokens === null) throw new Error("no tokens");
    expect(runs(tokens, { code: code, line: 0 })).toEqual([
      "keyword:export const ",
      "number:1",
    ]);
  });

  it("colours a diff's lines, signs included, and its hunks as comments", async () => {
    const { tokenize } = await freshHighlighter();
    const code = "@@ -1 +1 @@\n-old\n+new\n same";
    const tokens = await tokenize({ language: "diff", code });
    if (tokens === null) throw new Error("no tokens");
    expect(runs(tokens, { code: code, line: 0 })).toEqual([
      "comment:@@ -1 +1 @@",
    ]);
    expect(runs(tokens, { code: code, line: 1 })).toEqual(["removed:-old"]);
    expect(runs(tokens, { code: code, line: 2 })).toEqual(["added:+new"]);
    expect(runs(tokens, { code: code, line: 3 })).toEqual([]);
  });

  it("loads the engine at the first call only", async () => {
    const { tokenize } = await freshHighlighter();
    expect(loads.count).toBe(0);
    await tokenize({ language: "json", code: "{}" });
    await tokenize({ language: "yaml", code: "a: 1" });
    expect(loads.count).toBe(1);
  });

  it("loads nothing for a language the reader does not know", async () => {
    const { tokenize } = await freshHighlighter();
    expect(await tokenize({ language: "brainfuck", code: "+-" })).toBeNull();
    expect(loads.count).toBe(0);
  });

  it("gives nothing back when the engine fails, and says so once", async () => {
    const logged = vi.spyOn(console, "error").mockReturnValue(undefined);
    const { tokenize } = await freshHighlighter({
      LiveTokenizer: BrokenTokenizer,
    });
    expect(await tokenize({ language: "json", code: "{}" })).toBeNull();
    expect(await tokenize({ language: "yaml", code: "a: 1" })).toBeNull();
    expect(loads.count).toBe(1);
    expect(logged).toHaveBeenCalledOnce();
    expect(logged).toHaveBeenCalledWith(
      "The reader could not colour code",
      new Error("The engine broke"),
    );
    logged.mockRestore();
  });

  it("gives nothing back when the engine cannot load, and says so once", async () => {
    const logged = vi.spyOn(console, "error").mockReturnValue(undefined);
    vi.resetModules();
    vi.doMock("@pierre/highlights", () => {
      throw new Error("WebAssembly is refused");
    });
    const { tokenize } =
      await import("~/features/reader/lib/highlight/highlighter");
    expect(await tokenize({ language: "json", code: "{}" })).toBeNull();
    expect(await tokenize({ language: "json", code: "[]" })).toBeNull();
    expect(logged).toHaveBeenCalledOnce();
    logged.mockRestore();
    vi.doUnmock("@pierre/highlights");
  });

  it("says nothing for a language it does not know", async () => {
    const logged = vi.spyOn(console, "error").mockReturnValue(undefined);
    const { tokenize } = await freshHighlighter({
      isSupportedLanguage: () => false,
    });
    expect(await tokenize({ language: "json", code: "{}" })).toBeNull();
    expect(await tokenize({ language: "brainfuck", code: "+" })).toBeNull();
    expect(logged).not.toHaveBeenCalled();
    logged.mockRestore();
  });

  it("reads the wide records of a line too long for packed ones", async () => {
    const { tokenize } = await freshHighlighter({
      LiveTokenizer: WideTokenizer,
    });
    const tokens = await tokenize({ language: "typescript", code: "const x" });
    if (tokens === null) throw new Error("no tokens");
    expect(runs(tokens, { code: "const x", line: 0 })).toEqual([
      "keyword:const ",
    ]);
    expect(loads.disposed).toBe(1);
  });

  it("gives nothing back for a language the engine turns down", async () => {
    const { tokenize } = await freshHighlighter({
      isSupportedLanguage: () => false,
    });
    expect(await tokenize({ language: "json", code: "{}" })).toBeNull();
  });
});
