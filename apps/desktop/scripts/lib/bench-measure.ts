import {
  arrayField,
  isObject,
  nullableBooleanField,
  nullableStringField,
  numberField,
  objectField,
  recordField,
  stringField,
  stringsField,
} from "./json-fields.js";

export const FORMAT_VERSION = 1;
export const TRIALS = 10;
const REGRESSION_RATIO = 1.2;
const MAX_LOAD_PER_CORE = 0.5;

const MS_FLOOR = 50;
const MB_FLOOR = 30;
const BYTES_FLOOR = 1024 * 1024;
const MODEL = /^[A-Za-z]+\d+,\d+$/;

export type MemoryMb = {
  browserMb: number;
  rendererMb: number;
  gpuMb: number;
  hostMb: number;
  otherMb: number;
  totalMb: number;
};

export type Trial = {
  loadPerCore: number;
  spawnToWindowMs: number;
  windowShownMs: number;
  hostReadyMs: number;
  hostBootMs: number;
  memory: MemoryMb;
};

export type Stat = { median: number; min: number; p90: number };

export type Verdict = {
  status: "conclusive" | "inconclusive";
  reasons: string[];
};

export type Measure = {
  formatVersion: number;
  takenAt: string;
  app: {
    version: string;
    commit: string | null;
    dirty: boolean | null;
    buildId: string | null;
    channel: string;
  };
  machine: {
    model: string;
    platform: string;
    osVersion: string;
    arch: string;
    cores: number;
  };
  runtime: { electron: string; chrome: string; node: string };
  verdict: Verdict;
  trials: Trial[];
  summary: Record<string, Stat>;
  sizes: Record<string, number>;
};

export type Comparison = {
  metric: string;
  before: number;
  after: number;
  percent: number;
  exceeded: boolean;
};

function sorted(values: readonly number[]): number[] {
  return values.toSorted((a, b) => a - b);
}

export function median(values: readonly number[]): number {
  const list = sorted(values);
  const middle = Math.floor(list.length / 2);
  const high = list[middle] ?? Number.NaN;
  return list.length % 2 === 1
    ? high
    : ((list[middle - 1] ?? Number.NaN) + high) / 2;
}

export function p90(values: readonly number[]): number {
  const list = sorted(values);
  return list[Math.ceil(list.length * 0.9) - 1] ?? Number.NaN;
}

function metricsOf(trial: Trial): Record<string, number> {
  const { loadPerCore: _load, memory, ...times } = trial;
  return {
    ...times,
    ...Object.fromEntries(
      Object.entries(memory).map(([name, value]) => [`memory.${name}`, value]),
    ),
  };
}

export function summarize(trials: readonly Trial[]): Record<string, Stat> {
  const series = new Map<string, number[]>();
  for (const trial of trials) {
    for (const [name, value] of Object.entries(metricsOf(trial))) {
      series.set(name, [...(series.get(name) ?? []), value]);
    }
  }
  return Object.fromEntries(
    [...series].map(([name, values]) => [
      name,
      { median: median(values), min: Math.min(...values), p90: p90(values) },
    ]),
  );
}

export function floorOf(metric: string): number {
  if (metric.endsWith("Ms")) return MS_FLOOR;
  if (metric.endsWith("Mb")) return MB_FLOOR;
  return BYTES_FLOOR;
}

export function isOver(metric: string, before: number, after: number): boolean {
  return after > before * REGRESSION_RATIO && after - before > floorOf(metric);
}

export function judge(
  trials: readonly Trial[],
  summary: Record<string, Stat>,
): Verdict {
  const reasons: string[] = [];
  const load = Math.max(...trials.map((trial) => trial.loadPerCore));
  if (load > MAX_LOAD_PER_CORE) {
    reasons.push(
      `the Mac was busy: load per core reached ${load.toFixed(2)}, the limit is ${MAX_LOAD_PER_CORE}`,
    );
  }
  for (const [metric, stat] of Object.entries(summary)) {
    if (isOver(metric, stat.min, stat.p90)) {
      reasons.push(
        `${metric} is too noisy: min ${stat.min.toFixed(1)}, p90 ${stat.p90.toFixed(1)}`,
      );
    }
  }
  return {
    status: reasons.length === 0 ? "conclusive" : "inconclusive",
    reasons,
  };
}

function comparisonRows(
  metric: string,
  from: number | undefined,
  to: number | undefined,
): Comparison[] {
  return from === undefined || to === undefined
    ? []
    : [
        {
          metric,
          before: from,
          after: to,
          percent: from === 0 ? 0 : ((to - from) / from) * 100,
          exceeded: isOver(metric, from, to),
        },
      ];
}

export function compareMeasures(before: Measure, after: Measure): Comparison[] {
  return [
    ...Object.keys(after.summary).flatMap((metric) =>
      comparisonRows(
        metric,
        before.summary[metric]?.median,
        after.summary[metric]?.median,
      ),
    ),
    ...Object.keys(after.sizes).flatMap((metric) =>
      comparisonRows(metric, before.sizes[metric], after.sizes[metric]),
    ),
  ];
}

export function comparisonRefusal(
  before: Measure,
  after: Measure,
): string | null {
  for (const measure of [before, after]) {
    if (measure.verdict.status === "inconclusive") {
      return `INCONCLUSIVE, nothing compared: ${measure.verdict.reasons.join("; ")}`;
    }
  }
  if (before.machine.model !== after.machine.model) {
    return `not comparable: measured on ${before.machine.model} and ${after.machine.model}`;
  }
  return null;
}

export function baselineName(model: string): string {
  if (!MODEL.test(model)) {
    throw new Error(`"${model}" is not a Mac model identifier like Mac15,6`);
  }
  return `${model}.json`;
}

export function saveRefusal(measure: Measure): string | null {
  if (measure.verdict.status !== "conclusive") {
    return "an inconclusive measure cannot be a reference";
  }
  if (measure.app.dirty !== false || measure.app.commit === null) {
    return "a reference needs an app built from a clean commit";
  }
  return null;
}

export function parseMeasure(text: string): Measure {
  const value: unknown = JSON.parse(text);
  if (!isObject(value)) {
    throw new Error("a measure is a JSON object");
  }
  const version: unknown = Reflect.get(value, "formatVersion");
  if (version !== FORMAT_VERSION) {
    throw new Error(
      `format ${String(version)} is not ${FORMAT_VERSION}, the one this script reads`,
    );
  }
  for (const key of [
    "app",
    "machine",
    "runtime",
    "verdict",
    "summary",
    "sizes",
  ]) {
    if (!isObject(Reflect.get(value, key))) {
      throw new Error(`a measure needs "${key}"`);
    }
  }
  if (!Array.isArray(Reflect.get(value, "trials"))) {
    throw new Error('a measure needs "trials"');
  }
  return measureOf(value);
}

function statusOf(value: unknown): Verdict["status"] {
  const status = stringField(value, "status");
  if (status !== "conclusive" && status !== "inconclusive") {
    throw new Error(`"${status}" is not the status of a verdict`);
  }
  return status;
}

function trialOf(value: unknown): Trial {
  const memory = objectField(value, "memory");
  return {
    loadPerCore: numberField(value, "loadPerCore"),
    spawnToWindowMs: numberField(value, "spawnToWindowMs"),
    windowShownMs: numberField(value, "windowShownMs"),
    hostReadyMs: numberField(value, "hostReadyMs"),
    hostBootMs: numberField(value, "hostBootMs"),
    memory: {
      browserMb: numberField(memory, "browserMb"),
      rendererMb: numberField(memory, "rendererMb"),
      gpuMb: numberField(memory, "gpuMb"),
      hostMb: numberField(memory, "hostMb"),
      otherMb: numberField(memory, "otherMb"),
      totalMb: numberField(memory, "totalMb"),
    },
  };
}

function measureOf(value: object): Measure {
  const app = objectField(value, "app");
  const machine = objectField(value, "machine");
  const runtime = objectField(value, "runtime");
  const verdict = objectField(value, "verdict");
  return {
    formatVersion: numberField(value, "formatVersion"),
    takenAt: stringField(value, "takenAt"),
    app: {
      version: stringField(app, "version"),
      commit: nullableStringField(app, "commit"),
      dirty: nullableBooleanField(app, "dirty"),
      buildId: nullableStringField(app, "buildId"),
      channel: stringField(app, "channel"),
    },
    machine: {
      model: stringField(machine, "model"),
      platform: stringField(machine, "platform"),
      osVersion: stringField(machine, "osVersion"),
      arch: stringField(machine, "arch"),
      cores: numberField(machine, "cores"),
    },
    runtime: {
      electron: stringField(runtime, "electron"),
      chrome: stringField(runtime, "chrome"),
      node: stringField(runtime, "node"),
    },
    verdict: {
      status: statusOf(verdict),
      reasons: stringsField(verdict, "reasons"),
    },
    trials: arrayField(value, "trials").map((trial) => trialOf(trial)),
    summary: recordField(value, "summary", (summary, metric) => {
      const stat = objectField(summary, metric);
      return {
        median: numberField(stat, "median"),
        min: numberField(stat, "min"),
        p90: numberField(stat, "p90"),
      };
    }),
    sizes: recordField(value, "sizes", (sizes, name) =>
      numberField(sizes, name),
    ),
  };
}
