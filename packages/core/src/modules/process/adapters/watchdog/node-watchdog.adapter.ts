import { spawn } from "node:child_process";
import { closeSync, mkdirSync, openSync } from "node:fs";
import { Socket } from "node:net";
import { dirname } from "node:path";

import type { ProcessTree } from "@repo/core/libs/process/process-tree";
import type {
  WatchdogLink,
  WatchdogPort,
} from "@repo/core/modules/process/adapters/watchdog/watchdog.port";

export interface NodeWatchdogOptions {
  args: string[];
  logFile: string;
}

export class NodeWatchdogAdapter implements WatchdogPort {
  public constructor(private readonly options: NodeWatchdogOptions) {}

  public start(onExit: () => void): WatchdogLink {
    mkdirSync(dirname(this.options.logFile), { recursive: true });
    const log = openSync(this.options.logFile, "a");
    const child = spawn(process.execPath, this.options.args, {
      detached: true,
      stdio: ["pipe", "ignore", log],
      env: {
        ELECTRON_RUN_AS_NODE: "1",
        LC_ALL: "C",
        PATH: process.env.PATH ?? "",
      },
    });
    closeSync(log);
    child.once("exit", onExit);
    child.once("error", onExit);
    child.unref();
    const { stdin } = child;
    stdin?.on("error", () => {});
    if (stdin instanceof Socket) {
      stdin.unref();
    }
    return {
      send(trees: ProcessTree[]) {
        if (stdin?.writable) {
          stdin.write(`${JSON.stringify({ trees })}\n`);
        }
      },
    };
  }
}
