import { implement } from "@orpc/server";
import { serverContract } from "@repo/server-contract/index";

import { accessMiddleware, signedInMiddleware } from "~/rpc/access.middleware";
import { exceptionMiddleware } from "~/rpc/exception.middleware";
import {
  toAppendConversationChunkCommand,
  toChunkStored,
} from "~/rpc/mappers/conversations.mapper";
import type { ServerContext } from "~/rpc/server.context";

const os = implement(serverContract.conversations)
  .$context<ServerContext>()
  .use(exceptionMiddleware)
  .use(accessMiddleware);

export const conversationsRouter = {
  appendChunk: os.appendChunk
    .use(signedInMiddleware)
    .handler(async ({ context, input }) =>
      toChunkStored(
        await context.commandBus.execute(
          await toAppendConversationChunkCommand(input, context.viewer),
        ),
      ),
    ),
};
