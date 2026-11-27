import assert from "node:assert/strict";
import { test } from "node:test";

import {
  coverageProblems,
  lintTargetOf,
  oxlintRuns,
  parseJsonc,
  tscProjects,
  withDeclarations,
} from "./lint-targets.mts";

const OXLINT = "oxlint --format=default --deny-warnings";
const FLAGS = ["--format=default", "--deny-warnings"];

test("an oxlint run resolves its config and paths from the folder it cd's to", () => {
  assert.deepEqual(
    oxlintRuns(
      "apps/web",
      `cd ../.. && ${OXLINT} -c apps/web/.oxlintrc.json apps/web`,
    ),
    [{ config: "apps/web/.oxlintrc.json", flags: FLAGS, paths: ["apps/web"] }],
  );
  assert.deepEqual(
    oxlintRuns(
      "oxlint-plugins",
      `cd .. && ${OXLINT} -c oxlint-plugins/.oxlintrc.json oxlint-plugins`,
    ),
    [
      {
        config: "oxlint-plugins/.oxlintrc.json",
        flags: FLAGS,
        paths: ["oxlint-plugins"],
      },
    ],
  );
});

test("a script that chains two oxlint runs gives two runs", () => {
  assert.deepEqual(
    oxlintRuns(
      "apps/web",
      `cd ../.. && ${OXLINT} -c apps/web/.oxlintrc.json apps/web && ${OXLINT} -c apps/web/.oxlintrc.node.json apps/web/e2e apps/web/vite.config.ts`,
    ),
    [
      { config: "apps/web/.oxlintrc.json", flags: FLAGS, paths: ["apps/web"] },
      {
        config: "apps/web/.oxlintrc.node.json",
        flags: FLAGS,
        paths: ["apps/web/e2e", "apps/web/vite.config.ts"],
      },
    ],
  );
});

test("a root script resolves its paths from the root", () => {
  assert.deepEqual(
    oxlintRuns(".", `${OXLINT} -c config/oxlint/root.json scripts`),
    [
      {
        config: "config/oxlint/root.json",
        flags: FLAGS,
        paths: ["scripts"],
      },
    ],
  );
});

test("an oxlint run without a config is refused", () => {
  assert.throws(
    () => oxlintRuns("apps/web", `${OXLINT} apps/web/src`),
    /names no config/,
  );
});

test("a tsc run checks the tsconfig it names, or the folder's tsconfig.json", () => {
  assert.deepEqual(
    tscProjects(
      "apps/desktop",
      "tsc --noEmit && tsc --noEmit -p tsconfig.main.json",
    ),
    ["apps/desktop/tsconfig.json", "apps/desktop/tsconfig.main.json"],
  );
  assert.deepEqual(tscProjects(".", "tsc --noEmit"), ["tsconfig.json"]);
  assert.deepEqual(tscProjects("apps/web", "vite build"), []);
});

const web = {
  config: "apps/web/.oxlintrc.json",
  flags: FLAGS,
  paths: ["apps/web"],
  ignores: ["e2e/**", "**/routeTree.gen.ts"],
};
const webNode = {
  config: "apps/web/.oxlintrc.node.json",
  flags: FLAGS,
  paths: ["apps/web/e2e", "apps/web/vite.config.ts"],
  ignores: [],
};

test("a file goes to the first run whose paths hold it and whose config does not ignore it", () => {
  assert.equal(lintTargetOf("apps/web/src/main.tsx", [web, webNode]), web);
  assert.equal(
    lintTargetOf("apps/web/e2e/shell.spec.ts", [web, webNode]),
    webNode,
  );
  assert.equal(lintTargetOf("apps/web/vite.config.ts", [web, webNode]), web);
  assert.equal(
    lintTargetOf("apps/web/src/routeTree.gen.ts", [web, webNode]),
    null,
  );
  assert.equal(lintTargetOf("apps/webby/x.ts", [web, webNode]), null);
  assert.equal(lintTargetOf("tools/x.mts", [web, webNode]), null);
});

test("a source file that no lint run or no tsconfig covers is a problem", () => {
  const problems = coverageProblems({
    files: [
      "apps/web/src/main.tsx",
      "apps/web/e2e/shell.spec.ts",
      "apps/web/src/routeTree.gen.ts",
      "tools/x.mts",
    ],
    runs: [web, webNode],
    typed: new Set(["apps/web/src/main.tsx", "apps/web/src/routeTree.gen.ts"]),
    generated: new Set(["apps/web/src/routeTree.gen.ts"]),
    existing: () => true,
  });
  assert.deepEqual(problems, [
    "apps/web/e2e/shell.spec.ts: no tsconfig that a typecheck script runs includes it",
    "tools/x.mts: no oxlint run of a lint script covers it",
    "tools/x.mts: no tsconfig that a typecheck script runs includes it",
  ]);
});

test("a lint run that names a missing path is a problem", () => {
  assert.deepEqual(
    coverageProblems({
      files: [],
      runs: [webNode],
      typed: new Set(),
      generated: new Set(),
      existing: (path) => path !== "apps/web/vite.config.ts",
    }),
    [
      "apps/web/.oxlintrc.node.json: its lint run names apps/web/vite.config.ts, which does not exist",
    ],
  );
});

test("a declaration counts as typed when the JS file it describes is", () => {
  assert.deepEqual(
    [
      ...withDeclarations(new Set(["a/guards.mjs"]), [
        "a/guards.mjs",
        "a/guards.d.mts",
        "a/other.d.mts",
        "a/lib.d.ts",
      ]),
    ].toSorted(),
    ["a/guards.d.mts", "a/guards.mjs"],
  );
});

test("a run keeps its flags, so another tool can repeat it on other paths", () => {
  assert.deepEqual(
    oxlintRuns(
      "apps/web",
      "cd ../.. && oxlint --deny-warnings --config apps/web/.oxlintrc.json apps/web",
    ),
    [
      {
        config: "apps/web/.oxlintrc.json",
        flags: ["--deny-warnings"],
        paths: ["apps/web"],
      },
    ],
  );
});

test("a config with comments and trailing commas is read as oxlint reads it", () => {
  assert.deepEqual(
    parseJsonc(
      "a.json",
      '{\n  // why\n  "ignorePatterns": ["e2e/**"], /* more */\n}\n',
    ),
    { ignorePatterns: ["e2e/**"] },
  );
});
