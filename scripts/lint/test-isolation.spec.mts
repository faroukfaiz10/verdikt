import assert from "node:assert/strict";
import { test } from "node:test";

import { configProblem, scriptProblem } from "./test-isolation.mts";

test("a Vitest config must spread isolatedVitest and set no pool", () => {
  assert.equal(
    configProblem("a/vitest.config.ts", "test: { ...isolatedVitest() }"),
    null,
  );
  assert.notEqual(configProblem("a/vitest.config.ts", "test: {}"), null);
  assert.notEqual(
    configProblem(
      "a/vitest.config.ts",
      'test: { ...isolatedVitest(), pool: "threads" }',
    ),
    null,
  );
});

test("a vite config matters only when it holds tests", () => {
  assert.equal(configProblem("a/vite.config.ts", "server: {}"), null);
  assert.notEqual(configProblem("a/vite.config.ts", "test: {}"), null);
});

test("a Playwright config must drop the credentials", () => {
  assert.notEqual(configProblem("a/playwright.config.ts", ""), null);
  assert.equal(
    configProblem(
      "a/playwright.config.ts",
      'import { allowedTestVariables } from "../../scripts/test-env/isolated-env.mts"; allowedTestVariables(process.env)',
    ),
    null,
  );
});

test("node --test runs load the setup", () => {
  assert.notEqual(scriptProblem("t", "node --test x"), null);
  assert.equal(
    scriptProblem("t", "node --import ./scripts/test-env/setup.mts --test x"),
    null,
  );
});
