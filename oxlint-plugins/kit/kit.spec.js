import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { readName, readStaticKey, readStringLiteral } from "./ast.js";
import { suite } from "./cases.js";
import { moduleSourceVisitors } from "./module-sources.js";
import {
  afterLastSrc,
  fileStem,
  hasFolder,
  locateInPackageSource,
  segments,
  toPosix,
} from "./paths.js";
import { definePlugin, reportOnWholeFile } from "./plugin.js";

const forbidAbandonedSession = {
  id: "no-abandoned-session",
  meta: {
    type: "problem",
    schema: [
      {
        type: "object",
        properties: { tolerated: { type: "array", items: { type: "string" } } },
        additionalProperties: false,
      },
    ],
  },
  create(context) {
    const tolerated = context.options[0]?.tolerated ?? [];
    return {
      CallExpression(node) {
        if (
          node.callee.type !== "Identifier" ||
          node.callee.name !== "abandonSession"
        )
          return;
        const target = node.arguments[0];
        if (target?.type === "Identifier" && tolerated.includes(target.name))
          return;
        context.report({
          node,
          message: `This file abandons a session in ${context.filename.split("/").pop()}. Close it with closeSession instead.`,
        });
      },
    };
  },
};

const forbidLegacyAgents = {
  id: "no-legacy-agents",
  meta: { type: "problem", schema: [] },
  create(context) {
    return moduleSourceVisitors((node, source) => {
      if (source.startsWith("legacy-agents"))
        context.report({
          node,
          message: `This file loads ${source} through ${node.type}.`,
        });
    });
  },
};

const forbidScratchFiles = {
  id: "no-scratch-files",
  meta: { type: "problem", schema: [] },
  create(context) {
    return reportOnWholeFile(
      context,
      fileStem(context.filename).startsWith("scratch")
        ? "This file is a scratch file. Delete it."
        : null,
    );
  },
};

const literal = (value) => ({ type: "Literal", value });
const template = (expressions, ...cooked) => ({
  type: "TemplateLiteral",
  expressions,
  quasis: cooked.map((text) => ({ value: { cooked: text } })),
});
const identifier = (name) => ({ type: "Identifier", name });

describe("definePlugin", () => {
  const startTask = { id: "start-task", meta: {}, create: () => ({}) };
  const stopTask = { id: "stop-task", meta: {}, create: () => ({}) };

  it("names the plugin and keys every rule by its id", () => {
    const plugin = definePlugin("verdikt-tasks", [startTask, stopTask]);
    assert.equal(plugin.meta.name, "verdikt-tasks");
    assert.deepEqual(Object.keys(plugin.rules), ["start-task", "stop-task"]);
    assert.equal(plugin.rules["start-task"], startTask);
  });

  it("refuses two rules sharing an id", () => {
    assert.throws(
      () => definePlugin("verdikt-tasks", [startTask, { ...startTask }]),
      /start-task/,
    );
  });

  it("refuses a rule without an id", () => {
    assert.throws(
      () => definePlugin("verdikt-tasks", [{ meta: {}, create: () => ({}) }]),
      /id/,
    );
  });

  it("refuses a rule whose id is not a string", () => {
    assert.throws(
      () =>
        definePlugin("verdikt-tasks", [
          { id: 7, meta: {}, create: () => ({}) },
        ]),
      /id/,
    );
  });
});

describe("toPosix", () => {
  it("turns Windows separators into forward slashes", () => {
    assert.equal(
      toPosix("C:\\work\\agents\\src\\flow.ts"),
      "C:/work/agents/src/flow.ts",
    );
  });

  it("leaves a posix path untouched", () => {
    assert.equal(toPosix("/work/agents/flow.ts"), "/work/agents/flow.ts");
  });
});

describe("segments", () => {
  it("splits a path into its non-empty parts", () => {
    assert.deepEqual(segments("/work//agents/flow.ts"), [
      "work",
      "agents",
      "flow.ts",
    ]);
  });

  it("splits a Windows path too", () => {
    assert.deepEqual(segments("D:\\worktrees\\task.ts"), [
      "D:",
      "worktrees",
      "task.ts",
    ]);
  });
});

describe("afterLastSrc", () => {
  it("returns what follows the src folder", () => {
    assert.equal(
      afterLastSrc("/repo/apps/web/src/sessions/list.tsx"),
      "sessions/list.tsx",
    );
  });

  it("uses the deepest src folder when there are several", () => {
    assert.equal(
      afterLastSrc("/repo/src/vendor/src/agents/run.ts"),
      "agents/run.ts",
    );
  });

  it("handles a relative path starting with src", () => {
    assert.equal(afterLastSrc("src/flow.ts"), "flow.ts");
  });

  it("handles Windows separators", () => {
    assert.equal(
      afterLastSrc("C:\\repo\\src\\comments\\thread.ts"),
      "comments/thread.ts",
    );
  });

  it("returns null when no folder is called src", () => {
    assert.equal(afterLastSrc("/repo/source/srcs/task.ts"), null);
  });

  it("returns null when src is the file itself", () => {
    assert.equal(afterLastSrc("/repo/worktrees/src"), null);
  });
});

describe("hasFolder", () => {
  it("finds a folder anywhere in the path", () => {
    assert.equal(hasFolder("/repo/src/agents/domain/agent.ts", "domain"), true);
  });

  it("does not match a folder that only contains the name", () => {
    assert.equal(
      hasFolder("/repo/src/agents/subdomain/agent.ts", "domain"),
      false,
    );
    assert.equal(
      hasFolder("/repo/src/agents/domains/agent.ts", "domain"),
      false,
    );
  });

  it("does not treat the file name as a folder", () => {
    assert.equal(hasFolder("/repo/src/agents/domain", "domain"), false);
    assert.equal(hasFolder("/repo/src/agents/domain.ts", "domain"), false);
  });

  it("works on Windows paths", () => {
    assert.equal(hasFolder("C:\\repo\\artefacts\\store.ts", "artefacts"), true);
  });

  it("matches a run of folders written with slashes", () => {
    assert.equal(
      hasFolder("/repo/src/sessions/infra/repo.ts", "sessions/infra"),
      true,
    );
    assert.equal(
      hasFolder("/repo/src/sessions/x/infra/repo.ts", "sessions/infra"),
      false,
    );
  });
});

describe("fileStem", () => {
  it("drops the folders and the last extension", () => {
    assert.equal(fileStem("/repo/src/flows/flow-runner.ts"), "flow-runner");
  });

  it("keeps inner dots", () => {
    assert.equal(
      fileStem("C:\\repo\\task.service.spec.ts"),
      "task.service.spec",
    );
  });

  it("keeps a name without extension", () => {
    assert.equal(fileStem("/repo/bin/worktree"), "worktree");
  });

  it("keeps a dotfile whole", () => {
    assert.equal(fileStem("/repo/.agentrc"), ".agentrc");
  });
});

describe("locateInPackageSource", () => {
  it("places a file under the source folder of a package", () => {
    assert.deepEqual(
      locateInPackageSource(
        "/work/verdikt/apps/desktop/src/main/window.ts",
        "apps/desktop",
      ),
      {
        sourceDirectory: "/work/verdikt/apps/desktop/src",
        folders: ["main"],
        fileName: "window.ts",
        path: "main/window.ts",
      },
    );
  });

  it("places a file at the root of the source folder", () => {
    const place = locateInPackageSource(
      "/work/verdikt/packages/host/src/main.ts",
      "packages/host",
    );
    assert.deepEqual(place?.folders, []);
    assert.equal(place?.path, "main.ts");
  });

  it("resolves a relative path against the working directory", () => {
    assert.equal(
      locateInPackageSource("packages/db/src/index.ts", "packages/db")
        ?.sourceDirectory,
      `${process.cwd()}/packages/db/src`,
    );
  });

  it("uses the deepest match of the package path", () => {
    assert.equal(
      locateInPackageSource(
        "/work/apps/server/src/vendor/apps/server/src/app.module.ts",
        "apps/server",
      )?.path,
      "app.module.ts",
    );
  });

  it("handles Windows separators", () => {
    assert.equal(
      locateInPackageSource(
        "C:\\work\\apps\\server\\src\\routes\\health.ts",
        "apps/server",
      )?.path,
      "routes/health.ts",
    );
  });

  it("returns null for another package", () => {
    assert.equal(
      locateInPackageSource("/work/apps/web/src/main.ts", "apps/server"),
      null,
    );
  });

  it("returns null when the package path is only a suffix of a folder", () => {
    assert.equal(
      locateInPackageSource("/work/my-apps/server/src/main.ts", "apps/server"),
      null,
    );
  });

  it("returns null for the source folder itself", () => {
    assert.equal(
      locateInPackageSource("/work/apps/server/src", "apps/server"),
      null,
    );
  });

  it("returns null without a file name", () => {
    assert.equal(locateInPackageSource(undefined, "apps/server"), null);
  });
});

describe("readStringLiteral", () => {
  it("reads a string literal", () => {
    assert.equal(readStringLiteral(literal("agents")), "agents");
  });

  it("reads a template literal without expressions", () => {
    assert.equal(readStringLiteral(template([], "agents")), "agents");
  });

  it("returns null for a template literal with expressions", () => {
    assert.equal(
      readStringLiteral(template([identifier("id")], "agents/", "")),
      null,
    );
  });

  it("returns null for a literal that is not a string", () => {
    assert.equal(readStringLiteral(literal(7)), null);
  });

  it("returns null without a node", () => {
    assert.equal(readStringLiteral(undefined), null);
  });
});

const member = (property, computed) => ({ computed, property });

describe("readStaticKey", () => {
  it("reads a dotted property", () => {
    assert.equal(readStaticKey(member(identifier("run"), false)), "run");
  });

  it("reads a computed string key", () => {
    assert.equal(readStaticKey(member(literal("run"), true)), "run");
  });

  it("reads a computed template key without expressions", () => {
    assert.equal(readStaticKey(member(template([], "run"), true)), "run");
  });

  it("returns null for a computed variable", () => {
    assert.equal(readStaticKey(member(identifier("method"), true)), null);
  });

  it("returns null for a computed number", () => {
    assert.equal(readStaticKey(member(literal(0), true)), null);
  });

  it("returns null for a private name", () => {
    assert.equal(
      readStaticKey(member({ type: "PrivateIdentifier", name: "run" }, false)),
      null,
    );
  });
});

describe("readName", () => {
  it("reads an identifier", () => {
    assert.equal(readName(identifier("startAgent")), "startAgent");
  });

  it("reads a string module export name", () => {
    assert.equal(readName(literal("start-agent")), "start-agent");
  });
});

suite(forbidLegacyAgents, {
  accepts: [
    {
      title: "every way of loading another module",
      file: "agents/run.ts",
      source: [
        `import { run } from "agents";`,
        `export { stop } from "agents/stop";`,
        `export * from "agents/all";`,
        `export const local = 1;`,
        `await import("agents/lazy");`,
        `type Run = import("agents/types").Run;`,
        `require("agents/cjs");`,
      ].join("\n"),
    },
    {
      title: "a dynamic source the rule cannot read",
      file: "agents/run.ts",
      source:
        "const name = pick();\nawait import(`legacy-agents/${name}`);\nrequire(name);",
    },
    {
      title: "a call that is not require",
      file: "agents/run.ts",
      source: `load("legacy-agents");`,
    },
  ],
  rejects: [
    {
      title: "each kind of import, export and require",
      file: "agents/run.ts",
      source: [
        `import { run } from "legacy-agents";`,
        `export { stop } from "legacy-agents/stop";`,
        `export * from "legacy-agents/all";`,
        "await import(`legacy-agents/lazy`);",
        `type Run = import("legacy-agents/types").Run;`,
        `import legacy = require("legacy-agents/cjs");`,
        `require("legacy-agents/cjs");`,
      ].join("\n"),
      problems: [
        { says: /through ImportDeclaration/, line: 1 },
        { says: /through ExportNamedDeclaration/, line: 2 },
        { says: /through ExportAllDeclaration/, line: 3 },
        { says: /through ImportExpression/, line: 4 },
        { says: /through TSImportType/, line: 5 },
        { says: /through TSExternalModuleReference/, line: 6 },
        { says: /through CallExpression/, line: 7 },
      ],
    },
  ],
});

suite(forbidScratchFiles, {
  accepts: [
    {
      title: "a file with a real name",
      file: "agents/run.ts",
      source: "export const run = 1;",
    },
  ],
  rejects: [
    {
      title: "a scratch file reported once on the whole file",
      file: "agents/scratch-run.ts",
      source: "export const run = 1;\nexport const stop = 2;",
      problems: [{ says: /scratch file/, line: 1, column: 1 }],
    },
  ],
});

suite(forbidAbandonedSession, {
  accepts: [
    {
      title: "a session closed properly",
      file: "sessions/close.ts",
      source: "closeSession(current);",
    },
    {
      title: "a tolerated session passed through options",
      file: "sessions/cleanup.ts",
      source: "abandonSession(orphan);",
      options: [{ tolerated: ["orphan"] }],
    },
  ],
  rejects: [
    {
      title: "one abandoned session counted",
      file: "sessions/stop.ts",
      source: "abandonSession(current);",
      problems: 1,
    },
    {
      title: "an abandoned session located by line and column",
      file: "agents/run.ts",
      source: "const agent = start();\n  abandonSession(agent);",
      problems: [{ says: /abandons a session in run\.ts/, line: 2, column: 3 }],
    },
    {
      title: "two abandoned sessions in one file",
      file: "flows/teardown.ts",
      source: "abandonSession(first);\nabandonSession(second);",
      problems: [
        { says: /closeSession/, line: 1, column: 1 },
        { says: /closeSession/, line: 2 },
      ],
    },
    {
      title: "a session not on the tolerated list",
      file: "sessions/cleanup.ts",
      source: "abandonSession(current);",
      options: [{ tolerated: ["orphan"] }],
      problems: [{ says: /abandons a session/ }],
    },
  ],
});

suite(forbidAbandonedSession, {
  cwd: "/tmp/verdikt-worktree",
  accepts: [],
  rejects: [
    {
      title: "a rule run from another working directory",
      file: "/tmp/verdikt-worktree/tasks/drop.ts",
      source: "abandonSession(task);",
      problems: 1,
    },
  ],
});
