import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { distRefusal, measureForCommit } from "./bench-gate.js";
import { FORMAT_VERSION, type Measure } from "./bench-measure.js";

const COMMIT = "abc";

function measure(overrides: {
  commit?: string;
  dirty?: boolean;
  status?: "conclusive" | "inconclusive";
  takenAt?: string;
}): Measure {
  return {
    formatVersion: FORMAT_VERSION,
    takenAt: overrides.takenAt ?? "2026-11-06T00:00:00.000Z",
    app: {
      version: "1.0.0",
      commit: overrides.commit ?? COMMIT,
      dirty: overrides.dirty ?? false,
      buildId: "f00",
      channel: "test",
    },
    machine: {
      model: "Mac15,6",
      platform: "darwin",
      osVersion: "26",
      arch: "arm64",
      cores: 8,
    },
    runtime: { electron: "45", chrome: "140", node: "24" },
    verdict: { status: overrides.status ?? "conclusive", reasons: [] },
    trials: [],
    summary: {},
    sizes: {},
  };
}

describe("package:dist", () => {
  it("builds with a conclusive measure of this commit", () => {
    expect(
      distRefusal({ commit: COMMIT, dirty: false, measures: [measure({})] }),
    ).toBeNull();
  });

  it("refuses a modified repo, even with a measure", () => {
    expect(
      distRefusal({ commit: COMMIT, dirty: true, measures: [measure({})] }),
    ).toContain("modified");
  });

  it.each([
    ["no measure at all", []],
    ["a measure of another commit", [measure({ commit: "other" })]],
    ["an inconclusive measure", [measure({ status: "inconclusive" })]],
    ["a measure of a modified build", [measure({ dirty: true })]],
  ])("refuses %s", (_case, measures) => {
    expect(distRefusal({ commit: COMMIT, dirty: false, measures })).toContain(
      "no conclusive measure",
    );
  });

  it("keeps the latest measure of the commit for the release", () => {
    const old = measure({ takenAt: "2026-11-01T00:00:00.000Z" });
    const recent = measure({ takenAt: "2026-11-05T00:00:00.000Z" });

    expect(measureForCommit([recent, old], COMMIT)).toBe(recent);
  });
});

describe("the package scripts", () => {
  const manifest: { scripts: Record<string, string> } = JSON.parse(
    readFileSync(new URL("../../package.json", import.meta.url), "utf8"),
  );

  it.each(["package:dist", "package:dist:beta"])(
    "%s checks the measure before building, and records it after",
    (name) => {
      const script = manifest.scripts[name] ?? "";

      expect(script.startsWith("tsx scripts/bench-gate.ts && ")).toBe(true);
      expect(script.endsWith(" && tsx scripts/bench-release.ts")).toBe(true);
    },
  );

  it.each(["package", "package:beta"])("%s stays free of it", (name) => {
    expect(manifest.scripts[name]).not.toContain("bench-gate");
  });

  it.each(["package", "package:beta", "package:dist", "package:dist:beta"])(
    "%s rebuilds what it bundles and zips the maps",
    (name) => {
      expect(manifest.scripts[name]).toContain("build:bundles");
      expect(manifest.scripts[name]).toContain("pack-maps");
    },
  );
});
