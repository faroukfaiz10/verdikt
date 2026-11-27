import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  compareDependencies,
  edgesInCode,
  importedModules,
  type MapRelationship,
  type ModuleEdge,
  moduleOfGlossaryLink,
} from "./module-dependencies.mts";

const root = "packages/core/src/modules";
const folderOfName = new Map([
  ["Terminal", "terminal"],
  ["PTY", "pty"],
  ["Task", "task"],
]);

function compare(code: ModuleEdge[], relationships: MapRelationship[]) {
  return compareDependencies({
    code,
    relationships,
    folderOfName,
    relationshipsLine: 20,
  });
}

describe("importedModules", () => {
  test("reads static, type-only, re-exported and dynamic imports of core modules", () => {
    const source = [
      `import { PtyService } from "@repo/core/modules/pty/pty.service";`,
      `import type {`,
      `  TaskCreatedEvent,`,
      `} from "@repo/core/modules/task/domain/task/task-created.event";`,
      `export { X } from '@repo/core/modules/agent/agent.service';`,
      `const lazy = await import("@repo/core/modules/git/adapters/git/git.adapter");`,
      `import { Entity } from "@repo/core/libs/ddd/entity.base";`,
    ].join("\n");

    assert.deepEqual(importedModules(source), ["pty", "task", "agent", "git"]);
  });
});

describe("edgesInCode", () => {
  test("keeps the imports of module code, not of specs, of the module itself, or of config, logging and clock", () => {
    const edges = edgesInCode([
      {
        path: `${root}/terminal/terminal.service.ts`,
        source: [
          `import { PtyService } from "@repo/core/modules/pty/pty.service";`,
          `import { X } from "@repo/core/modules/terminal/terminal.config";`,
          `import { L } from "@repo/core/modules/logging/logging.service";`,
          `import { C } from "@repo/core/modules/config/config.service";`,
          `import { K } from "@repo/core/modules/clock/clock.service";`,
        ].join("\n"),
      },
      {
        path: `${root}/terminal/terminal.service.spec.ts`,
        source: `import { T } from "@repo/core/modules/task/task.service";`,
      },
      {
        path: "packages/core/src/test-utils/terminal-testing.ts",
        source: `import { T } from "@repo/core/modules/task/task.service";`,
      },
    ]);

    assert.deepEqual(edges, [{ provider: "pty", consumer: "terminal" }]);
  });
});

describe("moduleOfGlossaryLink", () => {
  test("reads the module folder of a context link", () => {
    assert.equal(
      moduleOfGlossaryLink(
        "./packages/core/src/modules/shell-environment/GLOSSARY.md",
      ),
      "shell-environment",
    );
    assert.equal(moduleOfGlossaryLink("./docs/GLOSSARY.md"), null);
  });
});

describe("compareDependencies", () => {
  test("accepts a map that says exactly what the code imports", () => {
    assert.deepEqual(
      compare(
        [{ provider: "pty", consumer: "terminal" }],
        [{ line: 21, from: "PTY", to: "Terminal", both: false }],
      ),
      [],
    );
  });

  test("names the bullet to add for an import the map leaves out", () => {
    const [problem, ...rest] = compare(
      [{ provider: "terminal", consumer: "task" }],
      [],
    );

    assert.equal(rest.length, 0);
    assert.ok(problem);
    assert.equal(problem.line, 20);
    assert.match(problem.reason, /- \*\*Terminal → Task\*\*: /);
  });

  test("flags a bullet whose dependency no import backs", () => {
    const [problem, ...rest] = compare(
      [],
      [{ line: 22, from: "PTY", to: "Terminal", both: false }],
    );

    assert.equal(rest.length, 0);
    assert.ok(problem);
    assert.equal(problem.line, 22);
    assert.match(problem.reason, /`Terminal` uses `PTY`/);
  });

  test("a bullet drawn the wrong way is both missing and stale", () => {
    const problems = compare(
      [{ provider: "pty", consumer: "terminal" }],
      [{ line: 23, from: "Terminal", to: "PTY", both: false }],
    );

    assert.deepEqual(
      problems.map(({ line }) => line),
      [23, 20],
    );
  });

  test("a two-way bullet needs an import each way", () => {
    assert.deepEqual(
      compare(
        [
          { provider: "task", consumer: "terminal" },
          { provider: "terminal", consumer: "task" },
        ],
        [{ line: 24, from: "Task", to: "Terminal", both: true }],
      ),
      [],
    );
    assert.equal(
      compare(
        [{ provider: "task", consumer: "terminal" }],
        [{ line: 24, from: "Task", to: "Terminal", both: true }],
      ).length,
      1,
    );
  });
});
