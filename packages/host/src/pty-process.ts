import { createPtyRunner } from "@repo/core/modules/pty/pty.runner";
import { readRunId } from "@repo/host/host-protocol";
import {
  isParentToPtyProcessMessage,
  type ParentToPtyProcessMessage,
  PTY_PROCESS_READY,
  PTY_PROCESS_SERVICE,
  PTY_PROCESS_SHUTDOWN,
  type PtyProcessToParentMessage,
} from "@repo/host/pty-process-protocol";
import { createParentChannel } from "@repo/host/transport/parent-channel";
import { createPinoLogger } from "@repo/logging/logger";

const run = readRunId(process.env);
const logger = createPinoLogger({
  level: "info",
  bindings:
    run === null
      ? { service: PTY_PROCESS_SERVICE }
      : { service: PTY_PROCESS_SERVICE, run },
  destination: 1,
});

process.on("uncaughtException", (error) => {
  logger.fatal("pty process crashed", { err: error });
  process.exit(1);
});

const channel = createParentChannel<
  ParentToPtyProcessMessage,
  PtyProcessToParentMessage
>(isParentToPtyProcessMessage);
const runner = createPtyRunner(logger);

channel.onParentLost(() => process.exit(0));
channel.onMessage((message, ports) => {
  if (message.type === PTY_PROCESS_SHUTDOWN) {
    process.exit(0);
  }
  for (const port of ports) {
    void runner.serve(port).then(() => {
      logger.warn("the host channel closed, the pty process stops");
      process.exit(0);
    });
  }
});
logger.info("pty process started", { pid: process.pid });
channel.send({ type: PTY_PROCESS_READY, pid: process.pid });
