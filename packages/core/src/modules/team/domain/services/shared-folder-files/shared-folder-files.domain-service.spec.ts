import { SharedFolderFilesDomainService } from "@repo/core/modules/team/domain/services/shared-folder-files/shared-folder-files.domain-service";
import { describe, expect, it } from "vitest";

describe("SharedFolderFilesDomainService", () => {
  const files = new SharedFolderFilesDomainService();

  it.each([
    { path: ".verdikt/tasks/fix-the-login/plan.md", copy: "plan.md" },
    { path: ".verdikt/tasks/fix-the-login/review.html", copy: "review.html" },
    { path: "docs/architecture.md", copy: "repo/docs/architecture.md" },
    { path: "README.md", copy: "repo/README.md" },
    {
      path: ".verdikt/tasks/fix-the-login/notes/deep.md",
      copy: "repo/.verdikt/tasks/fix-the-login/notes/deep.md",
    },
  ])("copies $path to $copy", ({ path, copy }) => {
    expect(files.copyOf(path)).toBe(copy);
  });
});
