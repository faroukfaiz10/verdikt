import { implement } from "@orpc/server";
import { serverContract } from "@repo/server-contract/index";

import { accessMiddleware, signedInMiddleware } from "~/rpc/access.middleware";
import { exceptionMiddleware } from "~/rpc/exception.middleware";
import {
  toDocumentContent,
  toListTaskDocumentsQuery,
  toReadDocumentQuery,
  toTaskDocuments,
  toUploadDocumentCommand,
  toUploaded,
} from "~/rpc/mappers/documents.mapper";
import type { ServerContext } from "~/rpc/server.context";

const os = implement(serverContract.documents)
  .$context<ServerContext>()
  .use(exceptionMiddleware)
  .use(accessMiddleware);

export const documentsRouter = {
  upload: os.upload
    .use(signedInMiddleware)
    .handler(async ({ context, input }) =>
      toUploaded(
        await context.commandBus.execute(await toUploadDocumentCommand(input)),
      ),
    ),
  list: os.list
    .use(signedInMiddleware)
    .handler(async ({ context, input }) =>
      toTaskDocuments(
        await context.queryBus.execute(
          toListTaskDocumentsQuery(input, context.viewer),
        ),
      ),
    ),
  read: os.read
    .use(signedInMiddleware)
    .handler(async ({ context, input }) =>
      toDocumentContent(
        await context.queryBus.execute(
          toReadDocumentQuery(input, context.viewer),
        ),
      ),
    ),
};
