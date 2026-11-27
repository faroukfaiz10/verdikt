import { suite } from "../../kit/cases.js";
import { plantModules } from "./module-sandbox.js";
import { technicalModuleIsNamedForItsPort as rule } from "./technical-module-is-named-for-its-port.js";

const { inCore, inApp } = plantModules({
  modules: [
    "terminal",
    "job-queue",
    "tasks",
    "health",
    "bull",
    "mailer",
    "notifier",
    "pager",
    "tracker",
    "idle",
    "artefact-store",
  ],
  files: {
    "terminal/adapters/terminal/terminal.port.ts":
      'export const TERMINAL_PORT = Symbol("terminal");\n',
    "job-queue/adapters/job-queue/job-queue.port.ts":
      "export const\n  JOB_QUEUE_PORT: unique symbol = Symbol();\n",
    "tasks/domain/task.aggregate.ts": "",
    "tasks/adapters/agent/agent.port.ts": "export const AGENT_PORT = 1;\n",
    "health/domain/probe.vo.ts": "",
    "bull/adapters/queue/bullmq.adapter.ts": "",
    "mailer/adapters/mailer/mailer.port.ts": "export const MAILER_TOKEN = 1;\n",
    "notifier/adapters/notifier/notifier.port.ts":
      "export let NOTIFIER_PORT = 1;\n",
    "pager/adapters/pager/pager.port.ts": "export const PAGER_PORT_V2 = 1;\n",
    "tracker/adapters/tracker/tracker.port.ts":
      "const TRACKER_PORT = 1;\nexport { TRACKER_PORT };\n",
    "artefact-store/adapters/s3/s3.adapter.ts": "",
    "artefact-store/adapters/gcs/gcs.adapter.ts": "",
  },
});
const source = "export class AnyModule {}";

suite(rule, {
  accepts: [
    {
      title: "a technical module whose port exports its token",
      file: inCore("terminal/terminal.module.ts"),
      source,
    },
    {
      title: "a kebab-case module with a typed token across lines",
      file: inCore("job-queue/job-queue.module.ts"),
      source,
    },
    {
      title: "a business module with a differently named port",
      file: inCore("tasks/tasks.module.ts"),
      source,
    },
    {
      title: "an exempt module",
      file: inCore("health/health.module.ts"),
      source,
    },
    {
      title: "a root file that is not the module file",
      file: inCore("bull/bull.service.ts"),
      source,
    },
    {
      title: "a module with no category",
      file: inCore("idle/idle.module.ts"),
      source,
    },
    {
      title: "an app module named after a vendor",
      file: inApp("bull/bull.module.ts"),
      source,
    },
  ],
  rejects: [
    {
      title: "a vendor-named module with only a queue capability",
      file: inCore("bull/bull.module.ts"),
      source,
      problems: [
        {
          says: /`adapters\/bull\/bull\.port\.ts` does not exist.*holds only `adapters\/queue\/`\./s,
        },
      ],
    },
    {
      title: "a module with two vendor capabilities and no own port",
      file: inCore("artefact-store/artefact-store.module.ts"),
      source,
      problems: [
        { says: /holds only `adapters\/(gcs|s3)\/`, `adapters\/(gcs|s3)\/`\./ },
      ],
    },
    {
      title: "a port exporting a token under another name",
      file: inCore("mailer/mailer.module.ts"),
      source,
      problems: [
        {
          says: /`adapters\/mailer\/mailer\.port\.ts`.*has no `export const MAILER_PORT`/s,
        },
      ],
    },
    {
      title: "a token declared with let",
      file: inCore("notifier/notifier.module.ts"),
      source,
      problems: [{ says: /has no `export const NOTIFIER_PORT`/ }],
    },
    {
      title: "a token with a longer name",
      file: inCore("pager/pager.module.ts"),
      source,
      problems: [{ says: /has no `export const PAGER_PORT`/ }],
    },
    {
      title: "a token re-exported through braces",
      file: inCore("tracker/tracker.module.ts"),
      source,
      problems: [{ says: /has no `export const TRACKER_PORT`/ }],
    },
  ],
});
