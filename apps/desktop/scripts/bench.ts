import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { availableParallelism, loadavg } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

import type { ElectronApplication } from "@playwright/test";

import {
  readLog,
  requireNumberField,
  stringField,
  waitForLine,
} from "../e2e/log-files.js";
import {
  baselinesDir,
  type BenchSession,
  openSession,
  readMachine,
  readMemory,
  readSizes,
  requirePackagedApp,
  resultsDir,
} from "./lib/bench-app.js";
import {
  baselineName,
  type Comparison,
  compareMeasures,
  comparisonRefusal,
  FORMAT_VERSION,
  judge,
  type Measure,
  parseMeasure,
  saveRefusal,
  summarize,
  type Trial,
  TRIALS,
} from "./lib/bench-measure.js";

const REST_MS = 5000;
const BETWEEN_TRIALS_MS = 1000;

async function ready(session: BenchSession): Promise<{
  shown: Record<string, unknown>;
  host: Record<string, unknown>;
  start: Record<string, unknown>;
}> {
  const line = (match: (entry: Record<string, unknown>) => boolean) =>
    waitForLine(session.logs, { file: "main.log", match, timeout: 30_000 });
  return {
    start: await line((entry) => entry.msg === "Verdikt starting"),
    shown: await line((entry) => entry.timing === "window-shown"),
    host: await line((entry) => entry.msg === "host ready"),
  };
}

function epoch(line: Record<string, unknown>): number {
  const time = line.time;
  return typeof time === "number" ? time : Date.parse(String(time));
}

async function runTrial(
  session: BenchSession,
  use: (app: ElectronApplication) => Promise<void>,
): Promise<Trial> {
  const loadPerCore = (loadavg()[0] ?? 0) / availableParallelism();
  const launchedAt = Date.now();
  const app = await session.launch();
  try {
    await app.firstWindow();
    const { shown, host } = await ready(session);
    await sleep(REST_MS);
    const memory = await readMemory(app);
    await use(app);
    const windowShownMs = requireNumberField(shown, "ms");
    const mainStart = epoch(shown) - windowShownMs;
    return {
      loadPerCore: Number(loadPerCore.toFixed(3)),
      spawnToWindowMs: epoch(shown) - launchedAt,
      windowShownMs,
      hostReadyMs: Number((epoch(host) - mainStart).toFixed(1)),
      hostBootMs: requireNumberField(host, "bootMs"),
      memory,
    };
  } finally {
    await session.stop(app);
  }
}

function formatValue(metric: string, value: number): string {
  if (metric.endsWith("Bytes")) return `${(value / 1024 / 1024).toFixed(1)} MB`;
  if (metric.endsWith("Mb")) return `${value.toFixed(1)} MB`;
  return `${value.toFixed(1)} ms`;
}

function printComparison(rows: readonly Comparison[]): void {
  for (const row of rows) {
    const flag = row.exceeded ? "  OVER" : "";
    console.log(
      `  ${row.metric.padEnd(24)} ${formatValue(row.metric, row.before).padStart(12)} -> ${formatValue(row.metric, row.after).padStart(12)}  ${row.percent >= 0 ? "+" : ""}${row.percent.toFixed(1)}%${flag}`,
    );
  }
}

async function measure(): Promise<Measure> {
  requirePackagedApp();
  const session = openSession();
  try {
    const context: {
      sizes: Record<string, number>;
      runtime: { electron: string; chrome: string; node: string };
      channel: string;
    } = {
      sizes: {},
      runtime: { electron: "", chrome: "", node: "" },
      channel: "",
    };
    console.log("preparing: one launch, not counted");
    await runTrial(session, async (app) => {
      context.sizes = await readSizes(app);
      context.runtime = await app.evaluate(() => ({
        electron: process.versions.electron,
        chrome: process.versions.chrome,
        node: process.versions.node,
      }));
    });
    await sleep(BETWEEN_TRIALS_MS);
    const trials: Trial[] = [];
    for (let index = 1; index <= TRIALS; index += 1) {
      const trial = await runTrial(session, () => Promise.resolve());
      trials.push(trial);
      console.log(
        `trial ${index}/${TRIALS}: window ${trial.spawnToWindowMs} ms, host ${trial.hostReadyMs} ms, memory ${trial.memory.totalMb.toFixed(0)} MB, load per core ${trial.loadPerCore}`,
      );
      await sleep(BETWEEN_TRIALS_MS);
    }
    const start = readLog(session.logs, "main.log").find(
      (line) => line.msg === "Verdikt starting",
    );
    if (start === undefined) {
      throw new Error("no Verdikt starting line in the last run's log");
    }
    const summary = summarize(trials);
    const dirty = start.dirty;
    return {
      formatVersion: FORMAT_VERSION,
      takenAt: new Date().toISOString(),
      app: {
        version: stringField(start, "version") ?? "",
        commit: stringField(start, "commit"),
        dirty: typeof dirty === "boolean" ? dirty : null,
        buildId: stringField(start, "buildId"),
        channel: stringField(start, "channel") ?? "",
      },
      machine: { ...readMachine(), cores: availableParallelism() },
      runtime: context.runtime,
      verdict: judge(trials, summary),
      trials,
      summary,
      sizes: context.sizes,
    };
  } finally {
    session.dispose();
  }
}

const save = process.argv.includes("--save");
const result = await measure();
mkdirSync(resultsDir, { recursive: true });
const stamp = result.takenAt.replaceAll(/[:.]/g, "-");
const shortCommit = (result.app.commit ?? "unknown").slice(0, 12);
const resultFile = join(resultsDir, `${stamp}-${shortCommit}.json`);
const text = `${JSON.stringify(result, null, 2)}\n`;
writeFileSync(resultFile, text);

console.log(`\nverdict: ${result.verdict.status.toUpperCase()}`);
for (const reason of result.verdict.reasons) {
  console.log(`  ${reason}`);
}
for (const [metric, stat] of Object.entries(result.summary)) {
  console.log(
    `  ${metric.padEnd(24)} median ${formatValue(metric, stat.median).padStart(12)}  min ${formatValue(metric, stat.min).padStart(12)}  p90 ${formatValue(metric, stat.p90).padStart(12)}`,
  );
}
for (const [metric, size] of Object.entries(result.sizes)) {
  console.log(
    `  ${metric.padEnd(24)} ${formatValue(metric, size).padStart(12)}`,
  );
}
console.log(`measure: ${resultFile}`);
console.log(
  `app: ${result.app.commit ?? "unknown commit"}${result.app.dirty === false ? "" : " (modified repo)"}`,
);

const baselineFile = join(baselinesDir, baselineName(result.machine.model));
if (save) {
  const refusal = saveRefusal(result);
  if (refusal !== null) {
    console.error(`reference not saved: ${refusal}`);
    process.exit(1);
  }
  mkdirSync(baselinesDir, { recursive: true });
  writeFileSync(baselineFile, text);
  console.log(`reference saved: ${baselineFile}`);
} else if (existsSync(baselineFile)) {
  const baseline = parseMeasure(readFileSync(baselineFile, "utf8"));
  const refusal = comparisonRefusal(baseline, result);
  if (refusal === null) {
    console.log(`\ncompared to the reference of ${baseline.takenAt}:`);
    printComparison(compareMeasures(baseline, result));
  } else {
    console.log(`\n${refusal}`);
  }
} else {
  console.log(
    `\nno reference for ${result.machine.model}: run bench --save when the Mac is calm`,
  );
}
