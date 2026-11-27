import type {
  RestoreRunResponseDto,
  RestoreRunSnapshotResponseDto,
} from "@repo/core/modules/archive/queries/get-restore-run/get-restore-run.response.dto";
import { RestoreWatchService } from "@repo/core/modules/archive/services/restore-run/restore-watch.service";
import { describe, expect, it } from "vitest";

const TASK = "0190a3c2-7b1e-7c00-8000-000000000001";

function runAt(step: RestoreRunResponseDto["step"]): RestoreRunResponseDto {
  return {
    step,
    kind: "task",
    failure: null,
    sessionId: null,
    worktree: {
      path: "/code/platform-worktrees/fix-the-login",
      shown: "/code/platform-worktrees/fix-the-login",
      branch: "fix-the-login",
      base: null,
    },
    documents: { count: null, folder: ".verdikt/tasks/fix-the-login" },
    port: null,
  };
}

async function firstOf(
  changes: AsyncGenerator<RestoreRunSnapshotResponseDto>,
): Promise<RestoreRunSnapshotResponseDto | undefined> {
  const { value } = await changes.next();
  return value ?? undefined;
}

describe("RestoreWatchService", () => {
  it("has no snapshot for a task it never published", () => {
    expect(new RestoreWatchService().snapshot(TASK)).toBeNull();
  });

  it("gives the last run published with its version, and skips the same run published twice", () => {
    const watch = new RestoreWatchService();

    watch.publish(TASK, runAt("worktree"));
    const first = watch.snapshot(TASK);
    watch.publish(TASK, runAt("worktree"));

    expect(watch.snapshot(TASK)).toEqual(first);
    watch.publish(TASK, null);
    expect(watch.snapshot(TASK)?.run).toBeNull();
    expect(watch.snapshot(TASK)?.next).toBeGreaterThan(first?.next ?? 0);
  });

  it("streams the runs published after a version, and stops when its signal aborts", async () => {
    const watch = new RestoreWatchService();
    watch.publish(TASK, runAt("worktree"));
    const after = watch.snapshot(TASK)?.next ?? 0;
    const left = new AbortController();
    const changes = watch.watch(
      { taskId: TASK, after },
      { signal: left.signal },
    );

    const next = firstOf(changes);
    watch.publish(TASK, runAt("documents"));

    await expect(next).resolves.toMatchObject({ run: { step: "documents" } });
    const ended = changes.next();
    left.abort();
    await expect(ended).resolves.toEqual({ done: true, value: undefined });
  });

  it("streams what is already published to a watcher from version 0", async () => {
    const watch = new RestoreWatchService();
    watch.publish(TASK, runAt("launch"));

    const changes = watch.watch({ taskId: TASK, after: 0 }, {});

    await expect(firstOf(changes)).resolves.toMatchObject({
      run: { step: "launch" },
    });
    await changes.return(undefined);
  });
});
