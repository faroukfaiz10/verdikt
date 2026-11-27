import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, before, describe, test } from "node:test";

import {
  MAX_MERGED_LINES,
  RULE,
  singleConsumerLibs,
  type Violation,
} from "./single-consumer-lib.mts";

const BOARD = "src/features/tasks/task-board.tsx";
const PANEL = "src/features/sessions/session-panel.ts";

type LibInput = {
  file: string;
  why: string;
  flagged: boolean;
  source: string;
  board?: string;
  panel?: string;
  extra?: Record<string, string>;
};

const libs: LibInput[] = [
  {
    file: "route-tree.gen.ts",
    why: "a lib git ignores, such as generated code its wrapper imports",
    flagged: false,
    source: "export const routeTree = 1;\n",
    board: 'import { routeTree } from "~/lib/route-tree.gen";',
    extra: { ".gitignore": "src/lib/route-tree.gen.ts\n" },
  },
  {
    file: "task-format.ts",
    why: "a lib reached by a single file through the ~ alias",
    flagged: true,
    source: "export const formatTask = 1;\n",
    board: 'import { formatTask } from "~/lib/task-format";',
  },
  {
    file: "session-clock.ts",
    why: "a lib whose opt-out directive comes after the first statement",
    flagged: true,
    source:
      "export const sessionClock = 1;\n// single-consumer-lib-disable -- placed after the code\n",
    board: 'import { sessionClock } from "../../lib/session-clock";',
  },
  {
    file: "agent-loader.ts",
    why: "a lib loaded once through a dynamic import",
    flagged: true,
    source: "export const agentLoader = 1;\n",
    board: 'export const loadAgent = () => import("~/lib/agent-loader");',
  },
  {
    file: "worktree-paths.ts",
    why: "a lib re-exported from a single file",
    flagged: true,
    source: "export const worktreePaths = 1;\n",
    board: 'export * from "~/lib/worktree-paths";',
  },
  {
    file: "flow-graph.ts",
    why: "a lib imported by two files",
    flagged: false,
    source: "export const flowGraph = 1;\n",
    board: 'import { flowGraph } from "../../lib/flow-graph";',
    panel:
      'import { flowGraph } from "~/lib/flow-graph";\nexport const sessionPanel = flowGraph;',
  },
  {
    file: "comment-parse.ts",
    why: "a lib whose own spec is its second consumer",
    flagged: false,
    source: "export const parseComment = 1;\n",
    board: 'import { parseComment } from "~/lib/comment-parse";',
    extra: {
      "src/lib/comment-parse.spec.ts":
        'import { parseComment } from "./comment-parse";\nvoid parseComment;\n',
    },
  },
  {
    file: "artefact-store.ts",
    why: "a lib that another spec mocks with vi.mock",
    flagged: false,
    source: "export const artefactStore = 1;\n",
    board: 'import { artefactStore } from "~/lib/artefact-store";',
    extra: {
      [PANEL.replace(/\.ts$/, ".spec.ts")]:
        'import { vi } from "vitest";\nvi.mock("~/lib/artefact-store");\nexport {};\n',
    },
  },
  {
    file: "test-env.ts",
    why: "a lib also loaded by a setup file outside the include list",
    flagged: false,
    source: "export const testEnv = 1;\n",
    board: 'import { testEnv } from "~/lib/test-env";',
    extra: { "vitest.setup.ts": 'import "./src/lib/test-env";\n' },
  },
  {
    file: "unused-agent.ts",
    why: "a lib nobody imports",
    flagged: false,
    source: "export const unusedAgent = 1;\n",
  },
  {
    file: "globals.d.ts",
    why: "a declaration file",
    flagged: false,
    source: "declare const verdiktGlobal: number;\n",
  },
  {
    file: "diff-view.ts",
    why: "a lib opening with a line-comment opt-out",
    flagged: false,
    source:
      "// single-consumer-lib-disable -- the review screen will need it too\nexport const diffView = 1;\n",
    board: 'import { diffView } from "~/lib/diff-view";',
  },
  {
    file: "review-queue.ts",
    why: "a lib opening with a block-comment opt-out",
    flagged: false,
    source:
      "/* single-consumer-lib-disable */\nexport const reviewQueue = 1;\n",
    board: 'import { reviewQueue } from "~/lib/review-queue";',
  },
  {
    file: "transcript.ts",
    why: "a lib too long to merge into its consumer",
    flagged: false,
    source: `export const transcript = 1;${"\n".repeat(MAX_MERGED_LINES)}`,
    board: 'import { transcript } from "~/lib/transcript";',
  },
];

const tsconfig = {
  include: ["src"],
  compilerOptions: {
    strict: true,
    jsx: "react-jsx",
    module: "esnext",
    moduleResolution: "bundler",
    paths: { "~/*": ["./src/*"] },
  },
};

function filesOf() {
  const linesFor = (key: "board" | "panel") =>
    libs.flatMap((lib) => lib[key] ?? []);
  return {
    "tsconfig.json": JSON.stringify(tsconfig),
    ...Object.fromEntries(
      libs.map((lib) => [`src/lib/${lib.file}`, lib.source]),
    ),
    ...Object.fromEntries(
      libs.flatMap((lib) => Object.entries(lib.extra ?? {})),
    ),
    [BOARD]: [
      ...linesFor("board"),
      "export const TaskBoard = () => <ul />;",
      "",
    ].join("\n"),
    [PANEL]: [...linesFor("panel"), ""].join("\n"),
  };
}

describe(RULE, () => {
  let workspace = "";
  let found: Violation[] = [];

  before(() => {
    workspace = realpathSync(
      mkdtempSync(join(tmpdir(), "verdikt-single-consumer-")),
    );
    for (const [relativePath, body] of Object.entries(filesOf())) {
      const target = join(workspace, relativePath);
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, body);
    }
    execFileSync("git", ["init", "--quiet"], { cwd: workspace });
    found = singleConsumerLibs(join(workspace, "tsconfig.json"));
  });

  after(() => rmSync(workspace, { recursive: true, force: true }));

  for (const { file, why, flagged } of libs) {
    test(`${flagged ? "flags" : "spares"} ${why}`, () => {
      const hit = found.find(
        (violation) => violation.file === join(workspace, "src/lib", file),
      );
      if (flagged)
        assert.deepEqual(hit, {
          file: join(workspace, "src/lib", file),
          consumer: join(workspace, BOARD),
        });
      else assert.equal(hit, undefined);
    });
  }

  test("lists the flagged libs sorted by path and nothing else", () => {
    const expected = [
      "agent-loader.ts",
      "session-clock.ts",
      "task-format.ts",
      "worktree-paths.ts",
    ];
    assert.deepEqual(
      found.map((violation) => violation.file),
      expected.map((file) => join(workspace, "src/lib", file)),
    );
  });
});
