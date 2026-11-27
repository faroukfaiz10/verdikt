import { describe, expect, it } from "vitest";

import { ownDocumentPath } from "~/lib/doc-path";

describe("ownDocumentPath", () => {
  it("joins the worktree's path and the document's path, spaces kept as they are", () => {
    expect(
      ownDocumentPath(
        "/Users/ada/Verdikt Worktrees/speed-up",
        ".verdikt/tasks/speed-up/plan v2.md",
      ),
    ).toBe(
      "/Users/ada/Verdikt Worktrees/speed-up/.verdikt/tasks/speed-up/plan v2.md",
    );
  });

  it("does not double the slash of a worktree path that ends with one", () => {
    expect(ownDocumentPath("/code/speed-up/", "docs/notes.md")).toBe(
      "/code/speed-up/docs/notes.md",
    );
  });

  it("gives no path while the worktree has none", () => {
    expect(ownDocumentPath(null, "plan.md")).toBeNull();
    expect(ownDocumentPath("", "plan.md")).toBeNull();
  });
});
