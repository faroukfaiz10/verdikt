import {
  countedOf,
  filesOf,
  statsOf,
} from "@repo/core/modules/git/adapters/git/git-uncommitted.mapper";
import { describe, expect, it } from "vitest";

const MODES = "N... 100644 100644 100644";
const HASHES = "1111 2222";

function ordinary(xy: string, path: string): string {
  return `1 ${xy} ${MODES} ${HASHES} ${path}\0`;
}

describe("filesOf", () => {
  it("names each ordinary change by its index and worktree letters", () => {
    const printed = [
      ordinary(".M", "src/app.ts"),
      ordinary("M.", "src/staged.ts"),
      ordinary("A.", "src/new.ts"),
      ordinary("AM", "src/new-edited.ts"),
      ordinary(".D", "src/gone.ts"),
      ordinary("D.", "src/staged-gone.ts"),
      ordinary("AD", "src/added-then-gone.ts"),
    ].join("");

    expect(filesOf(printed)).toEqual([
      { path: "src/app.ts", status: "modified" },
      { path: "src/staged.ts", status: "modified" },
      { path: "src/new.ts", status: "added" },
      { path: "src/new-edited.ts", status: "added" },
      { path: "src/gone.ts", status: "deleted" },
      { path: "src/staged-gone.ts", status: "deleted" },
      { path: "src/added-then-gone.ts", status: "deleted" },
    ]);
  });

  it("reads untracked files, a dirty submodule and an unmerged file", () => {
    const printed = [
      "? notes/draft.md\0",
      "1 .M S.M. 160000 160000 160000 3333 3333 vendor/lib\0",
      "u UU N... 100644 100644 100644 100644 1111 2222 3333 src/conflict.ts\0",
    ].join("");

    expect(filesOf(printed)).toEqual([
      { path: "notes/draft.md", status: "untracked" },
      { path: "vendor/lib", status: "modified" },
      { path: "src/conflict.ts", status: "modified" },
    ]);
  });

  it("keeps a path whole when it holds spaces or a line break", () => {
    const printed = `${ordinary(".M", "docs/a b.md")}? new\nline.txt\0`;

    expect(filesOf(printed)).toEqual([
      { path: "docs/a b.md", status: "modified" },
      { path: "new\nline.txt", status: "untracked" },
    ]);
  });

  it("reads a clean worktree as no file at all", () => {
    expect(filesOf("")).toEqual([]);
  });

  it("refuses a rename record, which --no-renames never prints", () => {
    const printed = `2 R. ${MODES} ${HASHES} R100 new.ts\0old.ts\0`;

    expect(filesOf(printed)).toBeNull();
  });

  it("refuses output cut before its last separator or a record it cannot read", () => {
    expect(filesOf(`${ordinary(".M", "a.ts")}? b.t`)).toBeNull();
    expect(filesOf("1 .M short\0")).toBeNull();
    expect(filesOf("x what\0")).toBeNull();
  });
});

describe("countedOf", () => {
  const stats = new Map([["src/app.ts", { added: 3, removed: 1 }]]);

  it("takes a tracked file's counts from the diff, and none when the diff lacks it", () => {
    expect(
      countedOf({
        file: { path: "src/app.ts", status: "modified" },
        stats,
        lines: null,
      }),
    ).toEqual({ path: "src/app.ts", status: "modified", added: 3, removed: 1 });
    expect(
      countedOf({
        file: { path: "src/other.ts", status: "deleted" },
        stats: null,
        lines: null,
      }),
    ).toEqual({
      path: "src/other.ts",
      status: "deleted",
      added: null,
      removed: null,
    });
  });

  it("counts an untracked file's lines as added, and nothing when they cannot be counted", () => {
    expect(
      countedOf({
        file: { path: "new.txt", status: "untracked" },
        stats,
        lines: 4,
      }),
    ).toEqual({ path: "new.txt", status: "untracked", added: 4, removed: 0 });
    expect(
      countedOf({
        file: { path: "logo.png", status: "untracked" },
        stats,
        lines: null,
      }),
    ).toEqual({
      path: "logo.png",
      status: "untracked",
      added: null,
      removed: null,
    });
  });
});

describe("statsOf", () => {
  it("reads the lines added and removed per path, and null for a binary file", () => {
    const printed = "3\t1\tsrc/app.ts\0-\t-\tlogo.png\x000\t4\tsrc/gone.ts\0";

    expect(statsOf(printed)).toEqual(
      new Map([
        ["src/app.ts", { added: 3, removed: 1 }],
        ["logo.png", { added: null, removed: null }],
        ["src/gone.ts", { added: 0, removed: 4 }],
      ]),
    );
  });

  it("keeps a path whole when it holds a tab, a space or a line break", () => {
    expect(statsOf("1\t0\ta\tb c\nd.txt\0")).toEqual(
      new Map([["a\tb c\nd.txt", { added: 1, removed: 0 }]]),
    );
  });

  it("refuses output cut short or a count it cannot read", () => {
    expect(statsOf("1\t0\ta.txt")).toBeNull();
    expect(statsOf("x\t0\ta.txt\0")).toBeNull();
    expect(statsOf("1\ta.txt\0")).toBeNull();
  });
});
