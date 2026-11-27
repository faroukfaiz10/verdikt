import { readStaticKey } from "../../kit/ast.js";
import { moduleSourceVisitors } from "../../kit/module-sources.js";
import {
  collectImports,
  isMainFile,
  locateRuntimeFile,
  noImports,
  readImported,
} from "./desktop-file.js";

const childProcess = /^(node:)?child_process(\/|$)/;

export const onlyHostSupervisorSpawnsProcesses = {
  id: "only-host-supervisor-spawns-processes",
  meta: {
    type: "problem",
    docs: {
      description:
        "Allow `utilityProcess.fork` and `child_process` only in apps/desktop/src/main/utility-child-supervisor.ts.",
    },
    schema: [],
    messages: {
      fork: "Only `src/main/utility-child-supervisor.ts` calls `utilityProcess.fork`, because the supervisor restarts the host and the pty process when they crash and stops them before the app quits; a process forked elsewhere outlives the app and answers nobody. Go through `UtilityChildSupervisor`.",
      childProcess:
        "Only `src/main/utility-child-supervisor.ts` may import `{{source}}`: a process the main process spawns runs with the user's full rights, outside Chromium's sandbox, so every child has to go through the supervisor that starts, watches and stops it. Go through `UtilityChildSupervisor`.",
    },
  },
  create(context) {
    const place = locateRuntimeFile(context.filename);
    if (place === null || isMainFile(place, "utility-child-supervisor.ts"))
      return {};
    let electron = noImports();
    const sources = moduleSourceVisitors((node, source) => {
      if (childProcess.test(source))
        context.report({ node, messageId: "childProcess", data: { source } });
    });
    return {
      ...sources,
      Program(program) {
        electron = collectImports(program, "electron");
      },
      MemberExpression(node) {
        if (
          readStaticKey(node) === "fork" &&
          readImported(node.object, electron) === "utilityProcess"
        )
          context.report({ node, messageId: "fork" });
      },
    };
  },
};
