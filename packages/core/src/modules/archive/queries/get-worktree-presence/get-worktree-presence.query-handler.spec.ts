import { GetWorktreePresenceQuery } from "@repo/core/modules/archive/queries/get-worktree-presence/get-worktree-presence.query";
import type { WorktreePresenceResponseDto } from "@repo/core/modules/archive/queries/get-worktree-presence/get-worktree-presence.response.dto";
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

const TASK = scriptTaskId(1);
const WORKTREE = `${SCRIPT_TEST_WORKTREES}/fix-the-login`;
const TEARDOWN_MS = 200;

describe("GetWorktreePresenceQueryHandler", () => {
  let bed: ArchiveBed;

  afterEach(async () => {
    await bed.module.close();
  });

  async function readyTask(): Promise<void> {
    bed = await bootArchives({ teardownMs: TEARDOWN_MS });
    await bed.createTask({ index: 1, title: "Fix the login" });
    const worktrees = bed.module.get(WorktreeService);
    await vi.waitFor(async () => {
      await expect(worktrees.placeOf(TASK)).resolves.not.toBeNull();
    });
  }

  function presence(): Promise<WorktreePresenceResponseDto> {
    return bed.queries.execute(new GetWorktreePresenceQuery({ taskId: TASK }));
  }

  it("says the worktree is present while its folder is there", async () => {
    await readyTask();
    await expect(presence()).resolves.toEqual({ kind: "present" });
  });

  it("says the worktree is missing once its folder is gone", async () => {
    await readyTask();
    bed.disk.dropFolder(WORKTREE);
    bed.git.dropFolder(WORKTREE);

    await expect(presence()).resolves.toMatchObject({ kind: "missing" });
  });
});
