import { describe, expect, it } from "vitest";

import {
  baselineName,
  compareMeasures,
  comparisonRefusal,
  floorOf,
  FORMAT_VERSION,
  isOver,
  judge,
  type Measure,
  median,
  p90,
  parseMeasure,
  saveRefusal,
  summarize,
  type Trial,
} from "./bench-measure.js";

function trial(spawnToWindowMs: number, loadPerCore = 0.1): Trial {
  return {
    loadPerCore,
    spawnToWindowMs,
    windowShownMs: 300,
    hostReadyMs: 200,
    hostBootMs: 90,
    memory: {
      browserMb: 100,
      rendererMb: 150,
      gpuMb: 50,
      hostMb: 80,
      otherMb: 30,
      totalMb: 410,
    },
  };
}

function measure(overrides: Partial<Measure> = {}): Measure {
  const trials = [trial(500), trial(510)];
  return {
    formatVersion: FORMAT_VERSION,
    takenAt: "2026-11-06T00:00:00.000Z",
    app: {
      version: "1.0.0",
      commit: "abc",
      dirty: false,
      buildId: "f00",
      channel: "test",
    },
    machine: {
      model: "Mac15,6",
      platform: "darwin",
      osVersion: "26.5",
      arch: "arm64",
      cores: 12,
    },
    runtime: { electron: "45.0.0", chrome: "140", node: "24" },
    verdict: { status: "conclusive", reasons: [] },
    trials,
    summary: summarize(trials),
    sizes: { appBytes: 300_000_000 },
    ...overrides,
  };
}

describe("the statistics of a bench", () => {
  it("takes the middle value as the median", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
  });

  it("takes the 9th of 10 values as the p90, leaving the worst one out", () => {
    expect(p90([1, 2, 3, 4, 5, 6, 7, 8, 9, 1000])).toBe(9);
  });

  it("sums every metric of the trials, memory included", () => {
    const summary = summarize([trial(100), trial(300), trial(200)]);

    expect(summary.spawnToWindowMs).toEqual({
      median: 200,
      min: 100,
      p90: 300,
    });
    expect(summary["memory.hostMb"]?.median).toBe(80);
    expect(summary).not.toHaveProperty("loadPerCore");
  });
});

describe("going over a reference", () => {
  it.each([
    ["spawnToWindowMs", 500, 601, true],
    ["spawnToWindowMs", 500, 599, false],
    ["spawnToWindowMs", 80, 120, false],
    ["hostReadyMs", 80, 131, true],
    ["memory.totalMb", 400, 481, true],
    ["memory.hostMb", 50, 75, false],
    ["appBytes", 300_000_000, 360_000_001, true],
    ["bundle.preloadBytes", 1000, 5000, false],
  ])("%s from %d to %d: %s", (metric, before, after, over) => {
    expect(isOver(metric, before, after)).toBe(over);
  });

  it("needs a bigger floor for a bigger unit", () => {
    expect(floorOf("hostBootMs")).toBe(50);
    expect(floorOf("memory.gpuMb")).toBe(30);
    expect(floorOf("appBytes")).toBe(1024 * 1024);
  });
});

describe("the verdict of a bench", () => {
  it("is conclusive on a calm Mac with close trials", () => {
    const trials = [trial(500), trial(505), trial(510)];

    expect(judge(trials, summarize(trials))).toEqual({
      status: "conclusive",
      reasons: [],
    });
  });

  it("is inconclusive on a busy Mac", () => {
    const trials = [trial(500), trial(505, 0.51)];

    const verdict = judge(trials, summarize(trials));

    expect(verdict.status).toBe("inconclusive");
    expect(verdict.reasons.join()).toContain("busy");
  });

  it("is inconclusive when the trials are as far apart as a regression", () => {
    const trials = [500, 500, 500, 500, 500, 500, 500, 500, 700, 700].map(
      (value) => trial(value),
    );

    const verdict = judge(trials, summarize(trials));

    expect(verdict.status).toBe("inconclusive");
    expect(verdict.reasons.join()).toContain("spawnToWindowMs");
  });

  it("is inconclusive on a disturbed run whose median still looks fine", () => {
    const trials = [259, 277, 290, 304, 306, 306, 311, 323, 341, 393].map(
      (value) => trial(value),
    );

    expect(judge(trials, summarize(trials)).status).toBe("inconclusive");
  });

  it("forgives a single slow trial, which the p90 leaves out", () => {
    const trials = [500, 500, 500, 500, 500, 500, 500, 500, 500, 2000].map(
      (value) => trial(value),
    );

    expect(judge(trials, summarize(trials)).status).toBe("conclusive");
  });
});

describe("comparing two measures", () => {
  it("flags what went over, on the medians and the sizes", () => {
    const slow = [trial(800), trial(800)];
    const rows = compareMeasures(
      measure(),
      measure({
        trials: slow,
        summary: summarize(slow),
        sizes: { appBytes: 400_000_000 },
      }),
    );

    expect(rows.find((row) => row.metric === "spawnToWindowMs")).toMatchObject({
      after: 800,
      exceeded: true,
    });
    expect(rows.find((row) => row.metric === "hostReadyMs")?.exceeded).toBe(
      false,
    );
    expect(rows.find((row) => row.metric === "appBytes")?.exceeded).toBe(true);
  });

  it("ignores a metric only one of them has", () => {
    const rows = compareMeasures(
      measure({ sizes: {} }),
      measure({ sizes: { newBytes: 1 } }),
    );

    expect(rows.some((row) => row.metric === "newBytes")).toBe(false);
  });

  it("compares nothing when one is inconclusive", () => {
    const noisy = measure({
      verdict: { status: "inconclusive", reasons: ["busy"] },
    });

    expect(comparisonRefusal(measure(), noisy)).toContain("INCONCLUSIVE");
    expect(comparisonRefusal(noisy, measure())).toContain("INCONCLUSIVE");
  });

  it("compares nothing across two Mac models", () => {
    const other = measure();
    other.machine.model = "Mac17,9";

    expect(comparisonRefusal(measure(), other)).toContain("not comparable");
  });

  it("accepts two conclusive measures of one model", () => {
    expect(comparisonRefusal(measure(), measure())).toBeNull();
  });
});

describe("a reference", () => {
  it("is named after the model", () => {
    expect(baselineName("Mac15,6")).toBe("Mac15,6.json");
  });

  it.each(["Someones-MacBook-Pro", "../Mac15,6", ""])(
    "is never named %j",
    (name) => {
      expect(() => baselineName(name)).toThrow("Mac model identifier");
    },
  );

  it("cannot be an inconclusive measure", () => {
    expect(
      saveRefusal(
        measure({ verdict: { status: "inconclusive", reasons: [] } }),
      ),
    ).toContain("inconclusive");
  });

  it("cannot come from a modified repo", () => {
    expect(
      saveRefusal(
        measure({
          app: {
            version: "1",
            commit: "abc",
            dirty: true,
            buildId: "f00",
            channel: "test",
          },
        }),
      ),
    ).toContain("clean commit");
  });

  it("can be a conclusive measure of a clean commit", () => {
    expect(saveRefusal(measure())).toBeNull();
  });
});

describe("the format of a measure", () => {
  it("reads back what it wrote", () => {
    expect(parseMeasure(JSON.stringify(measure()))).toEqual(measure());
  });

  it("refuses another format version", () => {
    expect(() =>
      parseMeasure(JSON.stringify({ ...measure(), formatVersion: 2 })),
    ).toThrow("format 2");
  });

  it.each([
    "app",
    "machine",
    "runtime",
    "verdict",
    "summary",
    "sizes",
    "trials",
  ])("refuses a measure without %s", (key) => {
    const { [key as keyof Measure]: _gone, ...rest } = measure();

    expect(() => parseMeasure(JSON.stringify(rest))).toThrow(key);
  });

  it("holds no path or computer name", () => {
    const text = JSON.stringify(measure());

    expect(text).not.toMatch(/\/Users\/|\.local|hostname/);
  });
});
