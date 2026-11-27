import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, describe, test } from "node:test";

import {
  browserExecutable,
  missingBrowsers,
  missingBuild,
  parseInvocation,
} from "./playwright-test.mts";

describe("parseInvocation", () => {
  test("drops the -- pnpm keeps before a script's arguments, which Playwright would otherwise ignore", () => {
    assert.deepEqual(
      parseInvocation(["--", "e2e/deep-link.spec.ts", "-g", "a title"]),
      {
        needs: [],
        browsers: [],
        args: ["e2e/deep-link.spec.ts", "-g", "a title"],
      },
    );
  });

  test("passes arguments without a leading -- unchanged", () => {
    assert.deepEqual(parseInvocation(["e2e/a.spec.ts", "--", "x"]), {
      needs: [],
      browsers: [],
      args: ["e2e/a.spec.ts", "--", "x"],
    });
    assert.deepEqual(parseInvocation([]), {
      needs: [],
      browsers: [],
      args: [],
    });
  });

  test("takes the files the script needs before the caller's arguments", () => {
    assert.deepEqual(
      parseInvocation([
        "--needs",
        "dist/a",
        "--needs-browser",
        "chromium",
        "--needs",
        "dist/b",
        "--",
        "e2e/a.spec.ts",
      ]),
      {
        needs: ["dist/a", "dist/b"],
        browsers: ["chromium"],
        args: ["e2e/a.spec.ts"],
      },
    );
  });
});

describe("missingBuild", () => {
  let appDir = "";

  before(() => {
    appDir = mkdtempSync(join(tmpdir(), "playwright-test-"));
    writeFileSync(
      join(appDir, "package.json"),
      JSON.stringify({ name: "app" }),
    );
    mkdirSync(join(appDir, "dist"));
    writeFileSync(join(appDir, "dist", "built"), "");
  });

  after(() => rmSync(appDir, { recursive: true, force: true }));

  test("names the missing build and the root command that makes it", () => {
    const problem = missingBuild(
      appDir,
      { needs: ["dist/built", "dist/absent"], browsers: [], args: [] },
      {},
    );
    assert.match(problem ?? "", /^app: dist\/absent missing/);
    assert.match(problem ?? "", /pnpm test:e2e --filter=app -- <specs>/);
  });

  test("lets a run through when the build is there, when it only lists, or when it tests a packaged app", () => {
    assert.equal(
      missingBuild(
        appDir,
        { needs: ["dist/built"], browsers: [], args: [] },
        {},
      ),
      null,
    );
    assert.equal(
      missingBuild(
        appDir,
        { needs: ["dist/absent"], browsers: [], args: ["--list"] },
        {},
      ),
      null,
    );
    assert.equal(
      missingBuild(
        appDir,
        { needs: ["dist/absent"], browsers: [], args: [] },
        { VERDIKT_E2E_EXECUTABLE: "/Applications/Verdikt Test.app" },
      ),
      null,
    );
  });

  test("names a browser Playwright has not installed and the pnpm command that installs it", () => {
    const problem = missingBrowsers(
      appDir,
      { needs: [], browsers: ["chromium"], args: [] },
      () => join(appDir, "no-browser-here"),
    );
    assert.match(problem ?? "", /^app: Playwright's chromium is not installed/);
    assert.match(
      problem ?? "",
      /pnpm --filter app exec playwright install chromium/,
    );
  });

  test("lets a run through when the browser is there or when it only lists", () => {
    const installed = join(appDir, "dist", "built");
    assert.equal(
      missingBrowsers(
        appDir,
        { needs: [], browsers: ["chromium"], args: [] },
        () => installed,
      ),
      null,
    );
    assert.equal(
      missingBrowsers(
        appDir,
        { needs: [], browsers: ["chromium"], args: ["--list"] },
        () => "",
      ),
      null,
    );
  });
});

describe("browserExecutable", () => {
  test("reads the path from @playwright/test, whose export is its test function", () => {
    const testFunction = Object.assign(() => undefined, {
      chromium: { executablePath: () => "/browsers/chromium" },
    });
    assert.equal(
      browserExecutable(testFunction, "chromium"),
      "/browsers/chromium",
    );
    assert.equal(browserExecutable(null, "chromium"), "");
  });
});
