import { suite } from "../../kit/cases.js";
import { electronImport, inMain, inPreload } from "./desktop-sandbox.js";
import { onlyHostSupervisorSpawnsProcesses as rule } from "./only-host-supervisor-spawns-processes.js";

const fork =
  /^Only `src\/main\/utility-child-supervisor\.ts` calls `utilityProcess\.fork`/;
const childProcess = (source) =>
  new RegExp(
    `^Only \`src/main/utility-child-supervisor\\.ts\` may import \`${source}\``,
  );

suite(rule, {
  accepts: [
    {
      title: "the supervisor forking a utility child",
      file: inMain("utility-child-supervisor.ts"),
      source: `${electronImport("utilityProcess")}import { spawn } from "node:child_process";\nutilityProcess.fork(entry, [], {});`,
    },
    {
      title: "a fork that is not Electron's",
      file: inMain("main.ts"),
      source: "cluster.fork();\nworkers.fork(entry);",
    },
    {
      title: "the supervisor spec mocking the fork",
      file: inMain("utility-child-supervisor.spec.ts"),
      source: `${electronImport("utilityProcess")}import { execFile } from "node:child_process";\nutilityProcess.fork(entry);`,
    },
  ],
  rejects: [
    {
      title: "main forking a process itself",
      file: inMain("main.ts"),
      source: `${electronImport("utilityProcess")}const child = utilityProcess.fork(entry);`,
      problems: [{ says: fork, line: 2 }],
    },
    {
      title: "child_process in every import form",
      file: inMain("auto-updater.ts"),
      source: `import { spawn } from "node:child_process";\nimport * as cp from "child_process";\nexport { exec } from "node:child_process";\nconst { fork } = await import("node:child_process");\nconst legacy = require("child_process");\ntype Child = import("node:child_process").ChildProcess;`,
      problems: [
        { says: childProcess("node:child_process"), line: 1 },
        { says: childProcess("child_process"), line: 2 },
        { says: childProcess("node:child_process"), line: 3 },
        { says: childProcess("node:child_process"), line: 4 },
        { says: childProcess("child_process"), line: 5 },
        { says: childProcess("node:child_process"), line: 6 },
      ],
    },
    {
      title: "the preload forking through a namespace",
      file: inPreload("preload.ts"),
      source: `import * as electron from "electron";\nelectron.utilityProcess.fork(entry);`,
      problems: [{ says: fork }],
    },
  ],
});
