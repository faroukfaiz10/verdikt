import { WorktreeRemovalDomainService } from "@repo/core/modules/worktree/domain/services/worktree-removal/worktree-removal.domain-service";
import type { RemovalFacts } from "@repo/core/modules/worktree/domain/worktree/worktree.types";
import { describe, expect, it } from "vitest";

const WORKTREES = "/home/Verdikt/worktrees";

const removable: RemovalFacts = {
  real: `${WORKTREES}/platform/fix`,
  worktreesFolder: WORKTREES,
  repoRoot: "/code/platform",
  folder: true,
  sameDevice: true,
};

const guard = new WorktreeRemovalDomainService();

describe("WorktreeRemovalDomainService", () => {
  it("lets through a folder of its own, two levels under the worktrees folder, on its volume", () => {
    expect(guard.assertRemovable(removable)).toBeNull();
  });

  it.each([
    ["it is the worktrees folder itself", WORKTREES],
    ["it is a repo's folder of worktrees", `${WORKTREES}/platform`],
    ["it is deeper than a worktree", `${WORKTREES}/platform/fix/src`],
    ["it is out of the worktrees folder", "/code/platform-fix"],
    [
      "it only starts like the worktrees folder",
      "/home/Verdikt/worktrees-old/platform/fix",
    ],
  ])("refuses a folder outside the worktrees when %s", (_why, real) => {
    expect(guard.assertRemovable({ ...removable, real })).toBe(
      "outside-worktrees",
    );
  });

  it("refuses the repository's own root", () => {
    expect(
      guard.assertRemovable({ ...removable, repoRoot: removable.real }),
    ).toBe("repo-root");
  });

  it("refuses a folder that holds the repository", () => {
    expect(
      guard.assertRemovable({
        ...removable,
        repoRoot: `${WORKTREES}/platform/fix/inner`,
      }),
    ).toBe("repo-root");
  });

  it("refuses a folder on another volume", () => {
    expect(guard.assertRemovable({ ...removable, sameDevice: false })).toBe(
      "other-device",
    );
  });

  it("refuses a link or a file", () => {
    expect(guard.assertRemovable({ ...removable, folder: false })).toBe(
      "not-a-folder",
    );
  });

  it.each<{ what: string; unread: Partial<RemovalFacts>; refusal: string }>([
    {
      what: "its real path",
      unread: { real: null },
      refusal: "outside-worktrees",
    },
    {
      what: "the worktrees folder",
      unread: { worktreesFolder: null },
      refusal: "outside-worktrees",
    },
    {
      what: "the repository's root",
      unread: { repoRoot: null },
      refusal: "repo-root",
    },
    {
      what: "its volume",
      unread: { sameDevice: null },
      refusal: "other-device",
    },
    { what: "its nature", unread: { folder: null }, refusal: "not-a-folder" },
  ])("refuses when it could not read $what", ({ unread, refusal }) => {
    expect(guard.assertRemovable({ ...removable, ...unread })).toBe(refusal);
  });

  it("gives the first refusal, in a fixed order", () => {
    expect(
      guard.assertRemovable({
        real: "/code/platform",
        worktreesFolder: WORKTREES,
        repoRoot: "/code/platform",
        folder: false,
        sameDevice: false,
      }),
    ).toBe("outside-worktrees");
    expect(
      guard.assertRemovable({
        ...removable,
        repoRoot: removable.real,
        folder: false,
        sameDevice: false,
      }),
    ).toBe("repo-root");
    expect(
      guard.assertRemovable({ ...removable, folder: false, sameDevice: false }),
    ).toBe("other-device");
  });

  it("marks a worktree as the task's own by a lock naming that task", () => {
    expect(guard.lockReason("0190a3c2-7b1e-7c00-8000-000000000001")).toBe(
      "verdikt:0190a3c2-7b1e-7c00-8000-000000000001",
    );
  });
});
