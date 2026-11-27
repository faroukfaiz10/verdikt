import { suite } from "../../kit/cases.js";
import { inHost } from "./host-sandbox.js";
import { onlyMainHandlesProcessSignals as rule } from "./only-main-handles-process-signals.js";

const says = (event) =>
  new RegExp(`^Only \`main\\.ts\` reacts to \`${event}\``);

suite(rule, {
  accepts: [
    {
      title: "main handling the signals",
      file: inHost("main.ts"),
      source:
        'process.once("SIGTERM", stop);\nprocess.on("SIGINT", stop);\nprocess.on("uncaughtException", fail);\nprocess.on("unhandledRejection", fail);\n',
    },
    {
      title: "the watchdog, a program of its own without a Nest context",
      file: inHost("watchdog.ts"),
      source:
        'process.on("SIGTERM", () => {});\nprocess.on("uncaughtException", fail);\n',
    },
    {
      title: "the pty process, a program of its own without a Nest context",
      file: inHost("pty-process.ts"),
      source: 'process.on("uncaughtException", fail);',
    },
    {
      title: "the parent channel listening for messages",
      file: inHost("transport/parent-channel.ts"),
      source: 'process.on("message", listener);',
    },
    {
      title: "a signal listener on another emitter",
      file: inHost("rpc/rpc.server.ts"),
      source: 'port.on("SIGTERM", stop);',
    },
    {
      title: "a file outside the host",
      file: "/work/verdikt/apps/server/src/main.ts",
      source: 'process.on("SIGTERM", stop);',
    },
  ],
  rejects: [
    {
      title: "the router stopping on SIGTERM",
      file: inHost("rpc/host.router.ts"),
      source: 'process.once("SIGTERM", stop);',
      problems: [{ says: says("SIGTERM"), line: 1, column: 1 }],
    },
    {
      title: "the composition root catching crashes",
      file: inHost("host.module.ts"),
      source:
        'process.on("uncaughtException", fail);\nprocess.addListener("unhandledRejection", fail);',
      problems: [
        { says: says("uncaughtException"), line: 1 },
        { says: says("unhandledRejection"), line: 2 },
      ],
    },
    {
      title: "a computed listener method",
      file: inHost("transport/parent-channel.ts"),
      source: 'process["once"]("SIGINT", stop);',
      problems: [{ says: says("SIGINT") }],
    },
  ],
});
