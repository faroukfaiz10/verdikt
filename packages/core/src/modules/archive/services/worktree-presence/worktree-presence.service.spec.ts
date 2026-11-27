import { RestoreRunAggregate } from "@repo/core/modules/archive/domain/restore-run/restore-run.aggregate";
import { WorktreePresenceService } from "@repo/core/modules/archive/services/worktree-presence/worktree-presence.service";
import type { GitPort } from "@repo/core/modules/git/adapters/git/git.port";
import { RepoGoneException } from "@repo/core/modules/repo/domain/repo/repo.exceptions";
import { RepoService } from "@repo/core/modules/repo/repo.service";
import { WorktreeService } from "@repo/core/modules/worktree/worktree.service";
import {
  type ArchiveBed,
  bootArchives,
} from "@repo/core/test-utils/archive-run-testing";
import {
  SCRIPT_TEST_WORKTREES,
  scriptTaskId,
} from "@repo/core/test-utils/script-testing";
import { afterEach, describe, expect, it, vi } from "vitest";

const ROOT = "/code/platform";
const TASK = scriptTaskId(1);
const WORKTREE = `${SCRIPT_TEST_WORKTREES}/fix-the-login`;
const SHOWN = "~/Verdikt/worktrees/platform/fix-the-login";
const TEARDOWN_MS = 200;
const PRESENT = { kind: "present" };
const GIT_CALLS = [
  "locate",
  "developerToolsInstalled",
  "version",
  "findRepository",
  "userName",
  "defaultBase",
  "branches",
  "addWorktree",
  "worktrees",
  "lockWorktree",
  "unlockWorktree",
  "removeWorktree",
  "uncommitted",
  "branchPlace",
] as const satisfies readonly (keyof GitPort)[];

describe("ArchiveService.worktreePresence", () => {
  let bed: ArchiveBed;

  afterEach(async () => {
    await bed.module.close();
  });

  async function readyTask(): Promise<string> {
    bed = await bootArchives({ teardownMs: TEARDOWN_MS });
    await bed.createTask({ index: 1, title: "Fix the login" });
    const worktrees = bed.module.get(WorktreeService);
    await vi.waitFor(async () => {
      await expect(worktrees.placeOf(TASK)).resolves.not.toBeNull();
    });
    return (await worktrees.forTasks([TASK])).get(TASK)?.branch ?? "";
  }

  function dropFolder(): void {
    bed.disk.dropFolder(WORKTREE);
    bed.git.dropFolder(WORKTREE);
  }

  function gitCalls(): () => number {
    const spies = GIT_CALLS.map((name) => vi.spyOn(bed.git, name));
    return () => spies.reduce((count, spy) => count + spy.mock.calls.length, 0);
  }

  it("is present, without a call to git, while the folder is there", async () => {
    await readyTask();
    const calls = gitCalls();

    await expect(bed.worktreePresence(1)).resolves.toEqual(PRESENT);

    expect(calls()).toBe(0);
  });

  it("is present when the folder cannot be read", async () => {
    await readyTask();
    dropFolder();
    bed.disk.failReads(true);

    await expect(bed.worktreePresence(1)).resolves.toEqual(PRESENT);
  });

  it("is present for a task with no ready worktree", async () => {
    await readyTask();

    await expect(
      bed.archives.worktreePresence(scriptTaskId(9)),
    ).resolves.toEqual(PRESENT);
  });

  it("is present for an archived task", async () => {
    await readyTask();
    await bed.archive(1);
    await bed.settled(1);
    dropFolder();

    await expect(bed.worktreePresence(1)).resolves.toEqual(PRESENT);
  });

  it("is present while a restore of the task runs", async () => {
    await readyTask();
    dropFolder();
    const worktrees = bed.module.get(WorktreeService);
    const recreate = worktrees.recreate.bind(worktrees);
    const held = Promise.withResolvers<undefined>();
    const reached = Promise.withResolvers<undefined>();
    vi.spyOn(worktrees, "recreate").mockImplementationOnce(async (input) => {
      reached.resolve(undefined);
      await held.promise;
      return recreate(input);
    });
    await bed.restoreWorktree(1, "kept");
    await reached.promise;

    await expect(bed.worktreePresence(1)).resolves.toEqual(PRESENT);
    held.resolve(undefined);
    await bed.restoreSettled(1);
  });

  it("is missing when a restore run says live but no restore runs", async () => {
    await readyTask();
    await bed.restoreRuns.save(
      RestoreRunAggregate.start({
        taskId: TASK,
        sessionId: null,
        at: bed.clock.now(),
        kind: "worktree",
        base: null,
      }),
    );
    dropFolder();

    await expect(bed.worktreePresence(1)).resolves.toMatchObject({
      kind: "missing",
    });
  });

  it("names nothing of a task with no ready worktree", async () => {
    await readyTask();

    await expect(
      bed.module.get(WorktreePresenceService).missing(scriptTaskId(9)),
    ).resolves.toEqual({
      kind: "missing",
      shown: "",
      branch: { name: "", state: "unknown", base: null },
    });
  });

  it("is missing with its branch kept when the branch is still local", async () => {
    const branch = await readyTask();
    dropFolder();

    await expect(bed.worktreePresence(1)).resolves.toEqual({
      kind: "missing",
      shown: SHOWN,
      branch: { name: branch, state: "kept", base: "main" },
    });
  });

  it.each([
    { holders: ["origin"], place: "only on a remote" },
    { holders: ["origin", "upstream"], place: "on two remotes" },
  ])("keeps the branch when it is $place", async ({ holders }) => {
    const branch = await readyTask();
    dropFolder();
    bed.git.addRepository({
      root: ROOT,
      originHead: "origin/main",
      branches: ["main"],
      remotes: Object.fromEntries(holders.map((remote) => [remote, [branch]])),
    });

    await expect(bed.worktreePresence(1)).resolves.toEqual({
      kind: "missing",
      shown: SHOWN,
      branch: { name: branch, state: "kept", base: "main" },
    });
  });

  it("says the branch is gone when no ref is left", async () => {
    const branch = await readyTask();
    dropFolder();
    bed.git.dropBranch(ROOT, branch);

    await expect(bed.worktreePresence(1)).resolves.toMatchObject({
      kind: "missing",
      branch: { name: branch, state: "gone", base: "main" },
    });
  });

  it("does not know the branch when git cannot read the repo", async () => {
    const branch = await readyTask();
    dropFolder();
    bed.git.removeRepository(ROOT);

    await expect(bed.worktreePresence(1)).resolves.toEqual({
      kind: "missing",
      shown: SHOWN,
      branch: { name: branch, state: "unknown", base: null },
    });
  });

  it("does not know the branch when the repo is gone", async () => {
    const branch = await readyTask();
    dropFolder();
    const calls = gitCalls();
    vi.spyOn(bed.module.get(RepoService), "get").mockRejectedValueOnce(
      new RepoGoneException("no repo has this id"),
    );

    await expect(bed.worktreePresence(1)).resolves.toEqual({
      kind: "missing",
      shown: SHOWN,
      branch: { name: branch, state: "unknown", base: null },
    });
    expect(calls()).toBe(0);
  });

  it("lets an unexpected error of the repo through", async () => {
    await readyTask();
    dropFolder();
    vi.spyOn(bed.module.get(RepoService), "get").mockRejectedValueOnce(
      new Error("the database is locked"),
    );

    await expect(bed.worktreePresence(1)).rejects.toThrow(
      "the database is locked",
    );
  });
});
