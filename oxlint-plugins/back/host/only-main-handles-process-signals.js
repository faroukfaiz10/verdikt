import {
  isHostFile,
  locateInHostSource,
  readProcessListener,
} from "./host-file.js";

const lifecycleEvents = new Set([
  "SIGTERM",
  "SIGINT",
  "uncaughtException",
  "unhandledRejection",
]);

const programFiles = ["main.ts", "watchdog.ts", "pty-process.ts"];

export const onlyMainHandlesProcessSignals = {
  id: "only-main-handles-process-signals",
  meta: {
    type: "problem",
    docs: {
      description:
        "Allow only packages/host/src/main.ts, and watchdog.ts and pty-process.ts which are programs of their own, to listen for process signals and crashes.",
    },
    schema: [],
    messages: {
      lifecycleListener:
        "Only `main.ts` reacts to `{{event}}`, because it owns the single shutdown path that closes the Nest context before the process exits, and a second listener races it. Route the reaction through `main.ts` instead.",
    },
  },
  create(context) {
    if (locateInHostSource(context.filename) === null) return {};
    if (programFiles.some((path) => isHostFile(context.filename, path)))
      return {};
    return {
      CallExpression(node) {
        const event = readProcessListener(node);
        if (event !== null && lifecycleEvents.has(event))
          context.report({
            node,
            messageId: "lifecycleListener",
            data: { event },
          });
      },
    };
  },
};
