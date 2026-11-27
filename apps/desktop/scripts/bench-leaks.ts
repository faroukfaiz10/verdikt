import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

import type { ElectronApplication } from "@playwright/test";

import { readLog, waitForLine } from "../e2e/log-files.js";
import {
  openSession,
  readMemory,
  requirePackagedApp,
  resultsDir,
} from "./lib/bench-app.js";
import {
  HOST_LIMIT_MB_PER_CYCLE,
  LEAK_CYCLES,
  MAIN_HEAP_LIMIT_MB_PER_CYCLE,
  readLeak,
} from "./lib/bench-leaks.js";

const SETTLE_MS = 500;
const MB = 1024 * 1024;

async function closeWindow(app: ElectronApplication): Promise<void> {
  await app.evaluate(async ({ BrowserWindow }) => {
    for (const window of BrowserWindow.getAllWindows()) {
      window.close();
    }
    while (BrowserWindow.getAllWindows().length > 0) {
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
  });
}

async function mainHeapAfterGc(app: ElectronApplication): Promise<number> {
  return app.evaluate(async () => {
    const v8 = process.getBuiltinModule("node:v8");
    const vm = process.getBuiltinModule("node:vm");
    v8.setFlagsFromString("--expose-gc");
    vm.runInNewContext("gc()");
    await new Promise((resolve) => setTimeout(resolve, 50));
    vm.runInNewContext("gc()");
    return process.memoryUsage().heapUsed;
  });
}

async function run(): Promise<number> {
  requirePackagedApp();
  const session = openSession();
  const app = await session.launch();
  const mainHeapMb: number[] = [];
  const hostMb: number[] = [];
  try {
    await app.firstWindow();
    await waitForLine(session.logs, {
      file: "main.log",
      match: (line) => line.msg === "host ready",
      timeout: 30_000,
    });
    for (let cycle = 1; cycle <= LEAK_CYCLES; cycle += 1) {
      await waitForLine(session.logs, {
        file: "main.log",
        match: () =>
          readLog(session.logs, "main.log").filter(
            (line) => line.timing === "window-shown",
          ).length >= cycle,
        timeout: 15_000,
      });
      await sleep(SETTLE_MS);
      await closeWindow(app);
      await sleep(SETTLE_MS);
      mainHeapMb.push((await mainHeapAfterGc(app)) / MB);
      hostMb.push((await readMemory(app)).hostMb);
      console.log(
        `cycle ${cycle}/${LEAK_CYCLES}: main heap ${mainHeapMb.at(-1)?.toFixed(2)} MB, host ${hostMb.at(-1)?.toFixed(1)} MB`,
      );
      await app.evaluate(({ app: electronApp }) => {
        electronApp.emit("activate");
      });
    }
    const mainHeap = readLeak(mainHeapMb, MAIN_HEAP_LIMIT_MB_PER_CYCLE);
    const host = readLeak(hostMb, HOST_LIMIT_MB_PER_CYCLE);
    const leaking = mainHeap.leaking || host.leaking;
    mkdirSync(resultsDir, { recursive: true });
    const stamp = new Date().toISOString().replaceAll(/[:.]/g, "-");
    const report = join(resultsDir, `leaks-${stamp}.json`);
    writeFileSync(
      report,
      `${JSON.stringify({ formatVersion: 1, mainHeapMb, hostMb, mainHeap, host, leaking }, null, 2)}\n`,
    );
    console.log(
      `main heap: ${mainHeap.slopeMbPerCycle.toFixed(3)} MB per cycle, rising ${(mainHeap.risingShare * 100).toFixed(0)}% of steps`,
    );
    console.log(
      `host: ${host.slopeMbPerCycle.toFixed(3)} MB per cycle, rising ${(host.risingShare * 100).toFixed(0)}% of steps`,
    );
    console.log(`report: ${report}`);
    if (!leaking) {
      console.log("no steady rise");
      return 0;
    }
    const snapshot = join(resultsDir, `leaks-${stamp}.heapsnapshot`);
    await app.evaluate((_electron, path) => {
      process.getBuiltinModule("node:v8").writeHeapSnapshot(path);
    }, snapshot);
    console.error(`STEADY RISE: main heap snapshot in ${snapshot}`);
    return 1;
  } finally {
    await session.stop(app);
    session.dispose();
  }
}

process.exitCode = await run();
