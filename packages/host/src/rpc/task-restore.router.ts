import { implement } from "@orpc/server";
import type { HostContext } from "@repo/host/rpc/host.router";
import {
  toAwaitRestoreQuery,
  toGetRestoreRunQuery,
  toGetWorktreePresenceQuery,
  toRestoredTask,
  toRestoreOutcome,
  toRestoreRunSnapshot,
  toRestoreTaskCommand,
  toRestoreWorktreeCommand,
  toWorktreePresence,
} from "@repo/host/rpc/mappers/task.mapper";
import { hostContract } from "@repo/sdk";

const os = implement(hostContract).$context<HostContext>();

export const taskRestoreRouter = {
  restore: os.task.restore.handler(async ({ context, input }) =>
    toRestoredTask(
      await context.commandBus.execute(toRestoreTaskCommand(input)),
    ),
  ),
  restoreRun: os.task.restoreRun.handler(async ({ context, input }) =>
    toRestoreRunSnapshot(
      await context.queryBus.execute(toGetRestoreRunQuery(input)),
    ),
  ),
  watchRestore: os.task.watchRestore.handler(({ context, input, signal }) =>
    context.archives.watchRestore(input, { signal }),
  ),
  restoreSettled: os.task.restoreSettled.handler(async ({ context, input }) =>
    toRestoreOutcome(
      await context.queryBus.execute(toAwaitRestoreQuery(input)),
    ),
  ),
  worktreePresence: os.task.worktreePresence.handler(
    async ({ context, input }) =>
      toWorktreePresence(
        await context.queryBus.execute(toGetWorktreePresenceQuery(input)),
      ),
  ),
  restoreWorktree: os.task.restoreWorktree.handler(async ({ context, input }) =>
    toRestoredTask(
      await context.commandBus.execute(toRestoreWorktreeCommand(input)),
    ),
  ),
};
