import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  LINT_DOC,
  pluginTableProblems,
  referenceProblems,
  type World,
} from "./doc-references.mts";

const FILES = new Set([
  "scripts/lint/adr-format.mts",
  "docs/agents/domain.md",
  "docs/adr",
  ".agents/notes.local.md",
]);

const world: World = {
  scripts: new Set(["lint", "lint:adr", "test:boot"]),
  packageNames: new Set(["@repo/host"]),
  rules: new Map([["verdikt-style", new Set(["no-comments"])]]),
  topLevel: new Set(["scripts", "docs", ".agents", "packages", "packages/sdk"]),
  agents: new Set(["context-reviewer"]),
  exists: (path) => FILES.has(path),
};

const reasons = (text: string, file = "AGENTS.md") =>
  referenceProblems([{ file, text }], world, []).map(
    ({ line, reason }) => `${line}: ${reason}`,
  );

describe("referenceProblems", () => {
  test("accepts scripts, files, links and rules that exist", () => {
    assert.deepEqual(
      reasons(
        [
          "Run `pnpm lint`, `pnpm run lint:adr` or `pnpm --filter @repo/host test:boot`.",
          "See `scripts/lint/adr-format.mts:12-30`, `./docs/adr/` and [the format](./domain.md#format).",
          "Write to `.agents/notes.local.md`; `verdikt-style/no-comments` refuses JSDoc.",
          "`pnpm exec tsx x.mts` and `pnpm install` are pnpm's own commands.",
        ].join("\n"),
        "docs/agents/lint.md",
      ),
      [],
    );
  });

  test("reports a script no package.json defines", () => {
    assert.deepEqual(reasons("Then `pnpm gen:module billing`."), [
      "1: `pnpm gen:module`: no package.json defines this script",
    ]);
  });

  test("reports a repo path or a link that leads nowhere", () => {
    assert.deepEqual(
      reasons(
        "Read `docs/agents/issue-tracker.md`.\nSee [it](./gone.md).",
        "docs/agents/lint.md",
      ),
      [
        "1: `docs/agents/issue-tracker.md`: no such file or folder",
        "2: link to ./gone.md: no such file",
      ],
    );
  });

  test("checks a script filtered to a package of the tree, and leaves one filtered to a package not there yet alone", () => {
    assert.deepEqual(
      reasons(
        "`pnpm --filter @repo/host gone` and `pnpm --filter desktop test:e2e:packaged`.",
      ),
      ["1: `pnpm gone`: no package.json defines this script"],
    );
  });

  test("checks a path inside a package of the tree, and leaves one inside a package not there yet alone", () => {
    assert.deepEqual(
      reasons("`packages/sdk/src/gone.ts` and `packages/core/src/index.ts`."),
      ["1: `packages/sdk/src/gone.ts`: no such file or folder"],
    );
  });

  test("reports a rule its plugin lacks, and a plugin that does not exist", () => {
    assert.deepEqual(
      reasons("`verdikt-style/no-static` and `verdikt-sql/no-raw`."),
      [
        "1: verdikt-style/no-static: verdikt-style has no such rule",
        "1: verdikt-sql/no-raw: no plugin is named verdikt-sql",
      ],
    );
  });

  test("accepts agents that exist, built-in agents included", () => {
    assert.deepEqual(
      reasons(
        "The `context-reviewer` sub-agent and the `general-purpose` agent help.\nOpen `/settings`, write to `/tmp`, see [the PR]({pr_url}).",
      ),
      [],
    );
  });

  test("reports any skill, and an agent that does not exist", () => {
    assert.deepEqual(
      reasons(
        "Use the `visual-pr` skill or the `/code-review` skill.\nLaunch the `codebase-locator` agent.",
      ),
      [
        "1: `visual-pr` skill: skills live in your agent config, not in this repo",
        "1: `code-review` skill: skills live in your agent config, not in this repo",
        "2: `codebase-locator` agent: no such agent in .claude/agents",
      ],
    );
  });

  test("leaves placeholders, paths outside the repo, packages and code blocks alone", () => {
    assert.deepEqual(
      reasons(
        [
          "`packages/core/src/modules/<context>/GLOSSARY.md`, `docs/adr/NNNN-x.md`, `src/main`, `components/ui`.",
          "The name `@verdikt-sh/cli` is reserved; `- [Billing](./billing/GLOSSARY.md)` is an example.",
          "```",
          "docs/adr/NNNN-<slug>.md [x](./nowhere.md)",
          "```",
        ].join("\n"),
      ),
      [],
    );
  });
});

describe("pluginTableProblems", () => {
  test("reports a plugin folder the table of the lint doc leaves out", () => {
    assert.deepEqual(
      pluginTableProblems("| `verdikt-style` | `shared/style` |", [
        "shared/style",
        "shared/eslint-core",
      ]).map(({ file, reason }) => `${file}: ${reason}`),
      [
        `${LINT_DOC}: oxlint-plugins/shared/eslint-core is missing from the table under "## Custom plugins"`,
      ],
    );
  });
});
