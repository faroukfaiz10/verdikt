import { suite } from "../../kit/cases.js";
import { onlyProcessAdaptersSignal as rule } from "./only-process-adapters-signal.js";

const service = "/repo/packages/core/src/modules/git/git.service.ts";
const says = (what) => new RegExp(`^\`${what}\` signals a pid nobody checked`);

suite(rule, {
  accepts: [
    {
      title: "the one signal helper of core",
      file: "/repo/packages/core/src/libs/process/process-signal.ts",
      source: "process.kill(pid, signal);",
    },
    {
      title: "the process adapter calling the signal helper",
      file: "/repo/packages/core/src/modules/process/adapters/process/node-process.adapter.ts",
      source:
        'import { sendSignal } from "@repo/core/libs/process/process-signal";',
    },
    {
      title: "the login shell read calling the signal helper",
      file: "/repo/packages/core/src/modules/shell-environment/adapters/shell-environment/node-shell-environment.adapter.ts",
      source:
        'import { sendSignal } from "@repo/core/libs/process/process-signal";',
    },
    {
      title: "a spec calling the signal helper",
      file: "/repo/packages/core/src/modules/pty/pty.service.spec.ts",
      source:
        'import { sendSignal } from "@repo/core/libs/process/process-signal";',
    },
    {
      title: "the desktop supervisor, which signals the child it holds",
      file: "/repo/apps/desktop/src/main/utility-child-supervisor.ts",
      source: 'process.kill(pid, "SIGKILL");',
    },
    {
      title: "a spec",
      file: "/repo/packages/host/src/main.spec.ts",
      source: 'process.kill(pid, "SIGKILL");',
    },
    {
      title: "the literal zero probe, which sends nothing",
      file: "/repo/packages/host/src/transport/parent-channel.ts",
      source: "process.kill(pid, 0);",
    },
    {
      title: "the kill of a child handle, which is not process.kill",
      file: service,
      source: "child.kill();",
    },
    {
      title: "another member of process",
      file: service,
      source: "process.cwd();",
    },
    {
      title: "another binding of process",
      file: service,
      source: "const { pid } = process;",
    },
    {
      title: "another import of node:process",
      file: service,
      source: 'import { cwd } from "node:process";',
    },
    {
      title: "the Reflect.get of another key",
      file: service,
      source: 'Reflect.get(process, "pid");',
    },
  ],
  rejects: [
    {
      title: "another module calling the signal helper",
      file: "/repo/packages/core/src/modules/pty/pty.service.ts",
      source:
        'import { sendSignal } from "@repo/core/libs/process/process-signal";',
      problems: [{ says: /^`sendSignal` is for the owners of a process only/ }],
    },
    {
      title: "a signal",
      file: service,
      source: 'process.kill(pid, "SIGTERM");',
      problems: [{ says: says("process.kill"), line: 1 }],
    },
    {
      title: "a call with no signal, which defaults to SIGTERM",
      file: service,
      source: "process.kill(pid);",
      problems: [{ says: says("process.kill"), line: 1 }],
    },
    {
      title: "a zero the rule cannot read as a literal",
      file: service,
      source: "const NONE = 0;\nprocess.kill(pid, NONE);",
      problems: [{ says: says("process.kill"), line: 2 }],
    },
    {
      title: "the zero probe taken as a value",
      file: service,
      source: "const probe = process.kill;\nprobe(pid, 0);",
      problems: [{ says: says("process.kill"), line: 1 }],
    },
    {
      title: "every other spelling",
      file: service,
      source: [
        'process["kill"](pid, "SIGTERM");',
        'globalThis.process.kill(pid, "SIGTERM");',
        "const { kill } = process;",
        "const { kill: stop } = globalThis.process;",
        'Reflect.get(process, "kill");',
        'import { kill as signal } from "node:process";',
      ].join("\n"),
      problems: [
        { says: says("process.kill"), line: 1 },
        { says: says("process.kill"), line: 2 },
        { says: says("const \\{ kill \\} = process"), line: 3 },
        { says: says("const \\{ kill \\} = process"), line: 4 },
        { says: says('Reflect.get\\(process, "kill"\\)'), line: 5 },
        { says: says('import \\{ kill \\} from "node:process"'), line: 6 },
      ],
    },
    {
      title: "the watchdog adapter, which goes through the process adapter",
      file: "/repo/packages/core/src/modules/process/adapters/watchdog/node-watchdog.adapter.ts",
      source: 'process.kill(pid, "SIGKILL");',
      problems: [{ says: says("process.kill"), line: 1 }],
    },
    {
      title: "the process adapter, which signals through the helper",
      file: "/repo/packages/core/src/modules/process/adapters/process/node-process.adapter.ts",
      source: 'process.kill(pid, "SIGKILL");',
      problems: [{ says: says("process.kill"), line: 1 }],
    },
    {
      title: "another desktop file",
      file: "/repo/apps/desktop/src/main/window.ts",
      source: 'process.kill(pid, "SIGKILL");',
      problems: [{ says: says("process.kill"), line: 1 }],
    },
  ],
});
