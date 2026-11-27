import assert from "node:assert/strict";
import { join } from "node:path";
import { describe, test } from "node:test";

import { packageOf, parseRequest, planRuns, refusal } from "./test-one.mts";

const ROOT = "/repo";
const PACKAGES = new Set([
  join(ROOT, "apps/web/package.json"),
  join(ROOT, "packages/core/package.json"),
  join(ROOT, "oxlint-plugins/package.json"),
]);
const exists = (path: string) => PACKAGES.has(path);

describe("parseRequest", () => {
  test("keeps the spec files apart from the flags and their values, drops the -- pnpm adds, and reads --watch", () => {
    assert.deepEqual(
      parseRequest([
        "--",
        "src/a.spec.ts",
        "-t",
        "a title",
        "--watch",
        "b.spec.tsx",
      ]),
      {
        watch: true,
        files: ["src/a.spec.ts", "b.spec.tsx"],
        flags: ["-t", "a title"],
      },
    );
  });
});

describe("packageOf", () => {
  test("finds the nearest package of a file, and the root for a file of no package", () => {
    assert.equal(
      packageOf(join(ROOT, "packages/core/src/x/a.spec.ts"), ROOT, exists),
      join(ROOT, "packages/core"),
    );
    assert.equal(
      packageOf(join(ROOT, "scripts/dev/a.spec.mts"), ROOT, exists),
      ROOT,
    );
  });
});

describe("planRuns", () => {
  test("runs each package's specs with its own vitest, from any folder, showing console output", () => {
    const runs = planRuns(
      parseRequest([
        "src/b.spec.tsx",
        "../../packages/core/src/a.spec.ts",
        "src/c.spec.ts",
      ]),
      join(ROOT, "apps/web"),
      ROOT,
      exists,
    );
    assert.deepEqual(runs, [
      {
        cwd: join(ROOT, "apps/web"),
        command: "pnpm",
        args: [
          "exec",
          "vitest",
          "run",
          "--silent=false",
          "src/b.spec.tsx",
          "src/c.spec.ts",
        ],
      },
      {
        cwd: join(ROOT, "packages/core"),
        command: "pnpm",
        args: ["exec", "vitest", "run", "--silent=false", "src/a.spec.ts"],
      },
    ]);
  });

  test("runs the node:test specs of the scripts and the lint plugins with node, from the root", () => {
    const [scripts, plugins] = planRuns(
      parseRequest(["scripts/dev/a.spec.mts", "oxlint-plugins/kit/b.spec.js"]),
      ROOT,
      ROOT,
      exists,
    );
    assert.deepEqual(scripts?.args.slice(-2), [
      "--test",
      "scripts/dev/a.spec.mts",
    ]);
    assert.equal(scripts?.cwd, ROOT);
    assert.equal(scripts?.command, process.execPath);
    assert.deepEqual(plugins?.args.at(-1), "oxlint-plugins/kit/b.spec.js");
  });

  test("runs a vitest spec of the root with the root's vitest config, and watches when asked", () => {
    const [run] = planRuns(
      parseRequest(["--watch", "scripts/test-env/a.spec.ts"]),
      ROOT,
      ROOT,
      exists,
    );
    assert.deepEqual(run?.args, [
      "exec",
      "vitest",
      "--silent=false",
      "--config",
      "scripts/test-env/vitest.config.ts",
      "--root",
      ".",
      "scripts/test-env/a.spec.ts",
    ]);
  });
});

describe("refusal", () => {
  test("asks for files, and watches one package at a time", () => {
    assert.match(refusal(parseRequest([]), []) ?? "", /pnpm test:one <file>/);
    const two = parseRequest([
      "--watch",
      "apps/web/src/a.spec.ts",
      "packages/core/src/b.spec.ts",
    ]);
    assert.match(
      refusal(two, planRuns(two, ROOT, ROOT, exists)) ?? "",
      /one package at a time/,
    );
    const one = parseRequest(["apps/web/src/a.spec.ts"]);
    assert.equal(refusal(one, planRuns(one, ROOT, ROOT, exists)), null);
  });
});
