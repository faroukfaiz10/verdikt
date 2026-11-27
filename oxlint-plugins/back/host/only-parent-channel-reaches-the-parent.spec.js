import { suite } from "../../kit/cases.js";
import { inHost } from "./host-sandbox.js";
import { onlyParentChannelReachesTheParent as rule } from "./only-parent-channel-reaches-the-parent.js";

const says = (what) =>
  new RegExp(
    `Only \`transport/parent-channel\\.ts\` talks to the parent process.*instead of \`${what}\``,
  );

suite(rule, {
  accepts: [
    {
      title: "the parent channel reading the parent port",
      file: inHost("transport/parent-channel.ts"),
      source:
        'const port = Reflect.get(process, "parentPort");\nconst send = process.send?.bind(process);\nprocess.on("message", () => {});\nprocess.once("disconnect", () => {});\n',
    },
    {
      title: "main reading the pid and the environment",
      file: inHost("main.ts"),
      source:
        'channel.send({ pid: process.pid });\nconst dir = process.env.HOME;\nReflect.get(process, "pid");\n',
    },
    {
      title: "a send on another object",
      file: inHost("main.ts"),
      source: "channel.send(message);\nport.on('message', () => {});\n",
    },
    {
      title: "a file outside the host",
      file: "/work/verdikt/apps/desktop/src/main/host.ts",
      source: "process.parentPort.postMessage(1);",
    },
  ],
  rejects: [
    {
      title: "main reading the parent port",
      file: inHost("main.ts"),
      source: "process.parentPort.postMessage({});",
      problems: [{ says: says("process\\.parentPort"), line: 1, column: 1 }],
    },
    {
      title: "the router sending through Node IPC",
      file: inHost("rpc/host.router.ts"),
      source: "process.send?.({ type: 'ready' });",
      problems: [{ says: says("process\\.send") }],
    },
    {
      title: "a computed access to send",
      file: inHost("main.ts"),
      source: 'process["send"]({});',
      problems: [{ says: says("process\\.send") }],
    },
    {
      title: "a reflected parent port",
      file: inHost("main.ts"),
      source: 'const port = Reflect.get(process, "parentPort");',
      problems: [{ says: says('Reflect\\.get\\(process, "parentPort"\\)') }],
    },
    {
      title: "a reflected access with a computed key",
      file: inHost("main.ts"),
      source: "const port = Reflect.get(process, key);",
      problems: [{ says: says("Reflect\\.get\\(process, …\\)") }],
    },
    {
      title: "a listener for parent messages",
      file: inHost("main.ts"),
      source: 'process.once("message", () => {});',
      problems: [{ says: says('process\\.on\\("message"\\)') }],
    },
    {
      title: "main listening for the parent leaving",
      file: inHost("main.ts"),
      source: 'process.once("disconnect", stop);',
      problems: [{ says: says('process\\.on\\("disconnect"\\)') }],
    },
    {
      title: "the entry listening for the parent leaving",
      file: inHost("entry.ts"),
      source: "process.prependListener(`disconnect`, stop);",
      problems: [{ says: says('process\\.on\\("disconnect"\\)') }],
    },
    {
      title: "a parent link in a spec",
      file: inHost("main.spec.ts"),
      source: "process.send?.({});",
      problems: [{ says: says("process\\.send") }],
    },
  ],
});
