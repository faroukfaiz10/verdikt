import { execFileSync } from "node:child_process";
import { join } from "node:path";

import { expect, test } from "@playwright/test";
import { requirePid } from "@repo/host/test/process-probe";

import { withApp } from "./launch-app.js";
import { requireNumberField, waitForLine } from "./log-files.js";

const PARENT_LOSS_TIMEOUT_MS = 5000;

function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error instanceof Error && Reflect.get(error, "code") === "EPERM";
  }
}

function descendantsOf(root: number): number[] {
  const parents = new Map<number, number>();
  for (const row of execFileSync("ps", ["-A", "-o", "pid=,ppid="], {
    encoding: "utf8",
    timeout: 5_000,
  }).split("\n")) {
    const [pid, ppid] = row.trim().split(/\s+/).map(Number);
    if (pid !== undefined && ppid !== undefined && !Number.isNaN(pid)) {
      parents.set(pid, ppid);
    }
  }
  const tree = new Set([root]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const [pid, ppid] of parents) {
      if (!tree.has(pid) && tree.has(ppid)) {
        tree.add(pid);
        grew = true;
      }
    }
  }
  tree.delete(root);
  return [...tree];
}

test.describe("desktop process lifecycle", () => {
  test.skip(process.platform === "win32", "reads the process tree with ps");

  test("the host never outlives a killed main process", async () => {
    const userData = test.info().outputPath("user-data");
    let survivors: number[] = [];
    try {
      await withApp(userData, async (app) => {
        await app.firstWindow();
        const ready = await waitForLine(join(userData, "logs"), {
          file: "main.log",
          match: (line) => line.service === "main" && line.msg === "host ready",
        });
        const hostPid = requireNumberField(ready, "pid");
        const mainPid = requirePid(app.process());
        expect(hostPid).toBeGreaterThan(0);
        expect(mainPid).toBeGreaterThan(0);
        expect(isAlive(hostPid)).toBe(true);
        const tree = descendantsOf(mainPid);
        expect(tree).toContain(hostPid);
        survivors = tree;

        process.kill(mainPid, "SIGKILL");

        await expect
          .poll(() => isAlive(hostPid), { timeout: PARENT_LOSS_TIMEOUT_MS })
          .toBe(false);
        await expect
          .poll(() => tree.filter(isAlive), { timeout: PARENT_LOSS_TIMEOUT_MS })
          .toEqual([]);
      });
    } finally {
      for (const pid of survivors.filter(isAlive)) {
        process.kill(pid, "SIGKILL");
      }
    }
  });
});
