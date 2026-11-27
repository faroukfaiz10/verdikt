import { execFileSync } from "node:child_process";
import {
  existsSync,
  lstatSync,
  mkdtempSync,
  readdirSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";

import {
  _electron as electron,
  type ElectronApplication,
} from "@playwright/test";

import {
  isolatedTestEnv,
  prepareTestHome,
} from "../../../../scripts/test-env/isolated-env.mts";
import { killProcessGroup } from "../../e2e/launched-processes.js";
import type { MemoryMb } from "./bench-measure.js";

const CLOSE_TIMEOUT_MS = 10_000;
const KB_PER_MB = 1024;
const HOST_NAME = "Verdikt Host";

export const appDir = fileURLToPath(new URL("../..", import.meta.url));
const benchDir = join(appDir, "bench");
export const resultsDir = join(benchDir, "results");
export const baselinesDir = join(benchDir, "baselines");
export const releasesDir = join(benchDir, "releases");

const appBundle = join(appDir, "release/test/mac-arm64/Verdikt Test.app");
const executable = join(appBundle, "Contents/MacOS/Verdikt Test");

export function requirePackagedApp(): void {
  if (!existsSync(executable)) {
    throw new Error(
      `no packaged app at ${executable}: run pnpm --filter desktop package first`,
    );
  }
}

export type BenchSession = {
  logs: string;
  launch(): Promise<ElectronApplication>;
  stop(app: ElectronApplication): Promise<void>;
  dispose(): void;
};

export function openSession(): BenchSession {
  const testHome = prepareTestHome();
  const userData = mkdtempSync(join(tmpdir(), "verdikt-bench-"));
  const env = isolatedTestEnv(process.env, testHome);
  delete env.VERDIKT_WEB_URL;
  env.VERDIKT_USER_DATA_DIR = userData;
  env.VERDIKT_INACTIVE = "1";
  env.VERDIKT_SHELL_ENV = "skip";
  env.VERDIKT_FIRST_LAUNCH = "skip";
  return {
    logs: join(userData, "logs"),
    launch: () =>
      electron.launch({
        executablePath: executable,
        args: ["--use-mock-keychain"],
        cwd: appDir,
        env,
      }),
    stop: async (app) => {
      const pid = app.process().pid;
      await Promise.race([
        app.close().catch(() => null),
        sleep(CLOSE_TIMEOUT_MS),
      ]);
      if (pid !== undefined) await killProcessGroup(pid);
    },
    dispose: () => {
      rmSync(userData, { recursive: true, force: true });
      rmSync(testHome.home, { recursive: true, force: true });
    },
  };
}

export async function readMemory(app: ElectronApplication): Promise<MemoryMb> {
  const metrics = await app.evaluate(({ app: electronApp }) =>
    electronApp.getAppMetrics().map((metric) => ({
      type: metric.type,
      name: metric.name ?? null,
      workingSetKb: metric.memory.workingSetSize,
    })),
  );
  const sum = (match: (metric: (typeof metrics)[number]) => boolean): number =>
    metrics
      .filter(match)
      .reduce((total, metric) => total + metric.workingSetKb, 0) / KB_PER_MB;
  const isHost = (metric: (typeof metrics)[number]): boolean =>
    metric.name === HOST_NAME;
  if (!metrics.some(isHost)) {
    throw new Error(`no process named ${HOST_NAME} in getAppMetrics`);
  }
  return {
    browserMb: sum((metric) => metric.type === "Browser"),
    rendererMb: sum((metric) => metric.type === "Tab"),
    gpuMb: sum((metric) => metric.type === "GPU"),
    hostMb: sum(isHost),
    otherMb: sum(
      (metric) =>
        !isHost(metric) && !["Browser", "Tab", "GPU"].includes(metric.type),
    ),
    totalMb: sum(() => true),
  };
}

function sizeOf(path: string): number {
  const stat = lstatSync(path);
  if (!stat.isDirectory()) {
    return stat.size;
  }
  return readdirSync(path).reduce(
    (total, entry) => total + sizeOf(join(path, entry)),
    0,
  );
}

export async function readSizes(
  app: ElectronApplication,
): Promise<Record<string, number>> {
  const bundles = await app.evaluate(() => {
    const fs = process.getBuiltinModule("node:fs");
    const path = process.getBuiltinModule("node:path");
    const root = path.join(process.resourcesPath, "app.asar", "dist");
    return Object.fromEntries(
      ["main", "preload", "host", "web"].map((name) => [
        `bundle.${name}Bytes`,
        fs
          .readdirSync(path.join(root, name), {
            recursive: true,
            encoding: "utf8",
          })
          .filter((file) => !file.split(path.sep).includes("node_modules"))
          .map((file) => fs.statSync(path.join(root, name, file)))
          .filter((stat) => stat.isFile())
          .reduce((total, stat) => total + stat.size, 0),
      ]),
    );
  });
  return {
    appBytes: sizeOf(appBundle),
    asarBytes: sizeOf(join(appBundle, "Contents/Resources/app.asar")),
    ...bundles,
  };
}

function commandOutput(command: string, ...args: string[]): string {
  return execFileSync(command, args, { encoding: "utf8" }).trim();
}

export function readMachine(): {
  model: string;
  platform: string;
  osVersion: string;
  arch: string;
} {
  return {
    model: commandOutput("sysctl", "-n", "hw.model"),
    platform: process.platform,
    osVersion: commandOutput("sw_vers", "-productVersion"),
    arch: process.arch,
  };
}
