import assert from "node:assert/strict";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, it } from "node:test";

import {
  FolderLedger,
  broken,
  isLeftover,
  isVacuous,
  judge,
  ruleIdOf,
  rulesByFile,
  sweep,
  topmostMissingFolder,
} from "./rule-fixtures-kit.mts";

describe("rule ids", () => {
  it("turns oxlint's plugin(rule) code into plugin/rule", () => {
    assert.equal(
      ruleIdOf("verdikt-ddd(no-aggregate-in-props)"),
      "verdikt-ddd/no-aggregate-in-props",
    );
    assert.equal(ruleIdOf("eslint(eqeqeq)"), "eslint/eqeqeq");
  });

  it("keeps a code without brackets as it is", () => {
    assert.equal(ruleIdOf("css-boundaries"), "css-boundaries");
  });

  it("groups rules by file and skips diagnostics missing a code or a file", () => {
    const grouped = rulesByFile([
      { code: "unicorn(no-new-array)", filename: "src/a.ts" },
      { code: "eslint(eqeqeq)", filename: "src/a.ts" },
      { code: "eslint(eqeqeq)", filename: null },
      { code: null, filename: "src/b.ts" },
    ]);
    assert.deepEqual([...grouped.keys()], ["src/a.ts"]);
    assert.deepEqual([...(grouped.get("src/a.ts") ?? [])].toSorted(), [
      "eslint/eqeqeq",
      "unicorn/no-new-array",
    ]);
  });
});

describe("judging a fixture", () => {
  const sample = {
    guards: "a session leaks",
    path: "x.ts",
    source: "",
    fires: ["a/one", "a/two"],
    silent: ["b/off"],
  };

  it("holds when every expected rule fires and no silent rule does", () => {
    const outcome = judge(
      sample,
      "c.json",
      new Set(["a/one", "a/two", "z/other"]),
    );
    assert.equal(broken(outcome), false);
  });

  it("names the expected rules that stayed quiet and the silent ones that fired", () => {
    const outcome = judge(sample, "c.json", new Set(["a/one", "b/off"]));
    assert.deepEqual(outcome.quiet, ["a/two"]);
    assert.deepEqual(outcome.loud, ["b/off"]);
    assert.equal(broken(outcome), true);
  });

  it("calls a fixture without any rule vacuous", () => {
    assert.equal(
      isVacuous({ guards: "g", path: "p", source: "", fires: [], silent: [] }),
      true,
    );
    assert.equal(
      isVacuous({
        guards: "g",
        path: "p",
        source: "",
        fires: [],
        silent: ["r/x"],
      }),
      false,
    );
    assert.equal(
      isVacuous({
        guards: "g",
        path: "p",
        source: "",
        fires: ["r/y"],
        silent: [],
      }),
      false,
    );
  });
});

describe("leftover names", () => {
  it("recognises the marker in any case, with or without its hyphen", () => {
    for (const name of [
      "lint-fixture-task.ts",
      "LintFixtureCase.ts",
      "use-lint-fixture-hook.tsx",
      "LINTFIXTURE.css",
    ]) {
      assert.equal(isLeftover(name), true, name);
    }
    for (const name of ["loading-indicator.tsx", "lint-fix.ts", "fixture.ts"]) {
      assert.equal(isLeftover(name), false, name);
    }
  });
});

describe("cleanup", () => {
  let root = "";

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "rule-fixtures-kit-"));
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it("finds the top-most folder a write would create", () => {
    mkdirSync(join(root, "src"));
    assert.equal(
      topmostMissingFolder(join(root, "src", "lib", "deep", "x.ts")),
      join(root, "src", "lib"),
    );
    assert.equal(topmostMissingFolder(join(root, "src", "x.ts")), null);
  });

  it("sweeps marked files and marked empty folders, and keeps real files", () => {
    const lib = join(root, "src", "lib");
    mkdirSync(join(lib, "lint-fixture-slice", "api"), { recursive: true });
    writeFileSync(join(lib, "worktree.ts"), "");
    writeFileSync(join(lib, "LintFixtureCase.ts"), "");
    writeFileSync(
      join(lib, "lint-fixture-slice", "api", "lint-fixture-hooks.queries.ts"),
      "",
    );
    mkdirSync(join(root, "src", "lint-fixture-core", "database", "flows"), {
      recursive: true,
    });
    sweep([join(root, "src"), join(root, "missing")]);
    assert.equal(existsSync(join(root, "src", "lint-fixture-core")), false);
    assert.deepEqual(readdirSync(lib), ["worktree.ts"]);
  });

  it("removes the folders a run created, also after a crashed run left them empty", () => {
    mkdirSync(join(root, "src"));
    const ledgerPath = join(root, "cache", "ledger.json");
    const crashed = new FolderLedger(ledgerPath);
    crashed.write(
      join(root, "src", "api", "lint-fixture-agent.queries.ts"),
      "",
    );
    crashed.write(
      join(
        root,
        "src",
        "features",
        "lint-fixture-slice",
        "lint-fixture-root.ts",
      ),
      "",
    );
    rmSync(join(root, "src", "api", "lint-fixture-agent.queries.ts"));
    rmSync(join(root, "src", "features", "lint-fixture-slice"), {
      recursive: true,
    });
    sweep([join(root, "src")]);
    assert.deepEqual(readdirSync(join(root, "src")).toSorted(), [
      "api",
      "features",
    ]);
    new FolderLedger(ledgerPath).release();
    assert.deepEqual(readdirSync(join(root, "src")), []);
    assert.equal(existsSync(ledgerPath), false);
  });

  it("keeps a created folder that someone filled with a real file", () => {
    mkdirSync(join(root, "src"));
    const ledger = new FolderLedger(join(root, "ledger.json"));
    ledger.write(join(root, "src", "lib", "lint-fixture-flow.ts"), "");
    writeFileSync(join(root, "src", "lib", "flow.ts"), "");
    sweep([join(root, "src")]);
    ledger.release();
    assert.deepEqual(readdirSync(join(root, "src", "lib")), ["flow.ts"]);
  });
});
