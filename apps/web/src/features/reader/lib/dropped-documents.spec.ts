import { describe, expect, it } from "vitest";

import { droppedDocumentsOf } from "~/features/reader/lib/dropped-documents";

const WORKTREE = "/a/wt";

function file(name: string): File {
  return new File(["x"], name);
}

function placed(pathByName: Record<string, string | null>) {
  return {
    worktreePath: WORKTREE,
    pathOfFile: (dropped: File) => pathByName[dropped.name] ?? null,
  };
}

describe("droppedDocumentsOf", () => {
  it("brings a Markdown or an HTML file of the worktree to its path in the worktree, whatever the case of its extension", () => {
    expect(
      droppedDocumentsOf(
        [file("rate-limits.md"), file("REPORT.HTML")],
        placed({
          "rate-limits.md": "/a/wt/docs/rate-limits.md",
          "REPORT.HTML": "/a/wt/REPORT.HTML",
        }),
      ),
    ).toEqual({
      paths: ["docs/rate-limits.md", "REPORT.HTML"],
      outside: [],
      refused: false,
    });
  });

  it("refuses a drop that holds no Markdown nor HTML file, and keeps the documents of a mixed one", () => {
    expect(
      droppedDocumentsOf(
        [file("shot.png"), file("notes.htm")],
        placed({ "shot.png": "/a/wt/shot.png" }),
      ),
    ).toEqual({ paths: [], outside: [], refused: true });
    expect(
      droppedDocumentsOf(
        [file("shot.png"), file("notes.md")],
        placed({ "notes.md": "/a/wt/notes.md" }),
      ),
    ).toEqual({ paths: ["notes.md"], outside: [], refused: false });
  });

  it("names a document with no path, one outside the worktree, and one of a sibling folder that starts like it", () => {
    expect(
      droppedDocumentsOf(
        [file("a.md"), file("b.md"), file("c.md")],
        placed({
          "a.md": null,
          "b.md": "/home/notes/b.md",
          "c.md": "/a/wt2/c.md",
        }),
      ),
    ).toEqual({ paths: [], outside: ["a.md", "b.md", "c.md"], refused: false });
  });

  it("names every document as outside while the worktree is not ready", () => {
    expect(
      droppedDocumentsOf([file("a.md")], {
        worktreePath: null,
        pathOfFile: () => "/a/wt/a.md",
      }),
    ).toEqual({ paths: [], outside: ["a.md"], refused: false });
  });

  it("refuses nothing when nothing is dropped", () => {
    expect(droppedDocumentsOf([], placed({}))).toEqual({
      paths: [],
      outside: [],
      refused: false,
    });
  });
});
