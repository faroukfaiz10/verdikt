import { implement } from "@orpc/server";
import type { HostContext } from "@repo/host/rpc/host.router";
import {
  toExportDone,
  toExported,
  toExportWorkCommand,
  toRevealExportCommand,
} from "@repo/host/rpc/mappers/export.mapper";
import { hostContract } from "@repo/sdk";

const os = implement(hostContract).$context<HostContext>();

export const exportRouter = {
  run: os.export.run.handler(async ({ context }) =>
    toExported(await context.commandBus.execute(toExportWorkCommand())),
  ),
  reveal: os.export.reveal.handler(async ({ context, input }) =>
    toExportDone(
      await context.commandBus.execute(toRevealExportCommand(input)),
    ),
  ),
};
