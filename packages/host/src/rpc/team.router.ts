import { implement } from "@orpc/server";
import type { HostContext } from "@repo/host/rpc/host.router";
import {
  toBoard,
  toGetBoardQuery,
  toGetMemberTaskQuery,
  toListSharedFoldersQuery,
  toMemberDocumentPath,
  toMemberDocumentPathQuery,
  toMemberDocumentRead,
  toMemberTask,
  toReadMemberDocumentQuery,
  toSharedFolders,
  toStartedTask,
  toStartMemberSessionCommand,
} from "@repo/host/rpc/mappers/team.mapper";
import { hostContract } from "@repo/sdk";

const os = implement(hostContract).$context<HostContext>();

export const teamRouter = {
  board: os.team.board.handler(async ({ context }) =>
    toBoard(await context.queryBus.execute(toGetBoardQuery())),
  ),
  watchBoard: os.team.watchBoard.handler(({ context, input, signal }) =>
    context.team.watchBoard(input, { signal }),
  ),
  task: os.team.task.handler(async ({ context, input }) =>
    toMemberTask(await context.queryBus.execute(toGetMemberTaskQuery(input))),
  ),
  watchTask: os.team.watchTask.handler(({ context, input, signal }) =>
    context.team.watchTask(input, { signal }),
  ),
  readDocument: os.team.readDocument.handler(async ({ context, input }) =>
    toMemberDocumentRead(
      await context.queryBus.execute(toReadMemberDocumentQuery(input)),
    ),
  ),
  documentPath: os.team.documentPath.handler(async ({ context, input }) =>
    toMemberDocumentPath(
      await context.queryBus.execute(toMemberDocumentPathQuery(input)),
    ),
  ),
  startSession: os.team.startSession.handler(async ({ context, input }) =>
    toStartedTask(
      await context.commandBus.execute(toStartMemberSessionCommand(input)),
    ),
  ),
  sharedFolders: os.team.sharedFolders.handler(async ({ context }) =>
    toSharedFolders(await context.queryBus.execute(toListSharedFoldersQuery())),
  ),
};
