import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, before, describe, test } from "node:test";

import {
  RULE,
  cssBoundaryViolations,
  type Boundaries,
} from "./css-boundaries.mts";

const SHELL = "src/components/shell.css";

const fixture = {
  "tsconfig.json": JSON.stringify({
    compilerOptions: { paths: { "~/*": ["src/*"] }, baseUrl: "." },
  }),
  "src/index.css": "",
  "src/app.css": "",
  "src/boot.ts": "",
  "src/components/card.css": "",
  [SHELL]: "",
  "src/lib/theme.css": "",
  "src/lib/relay/package.json": JSON.stringify({
    main: "../../features/tasks/badge.css",
  }),
  "src/lib/toolkit/package.json": JSON.stringify({
    main: "../../features/sessions/plugin.js",
    style: "toolkit.css",
  }),
  "src/lib/toolkit/toolkit.css": "",
  "src/features/tasks/package.json": JSON.stringify({ style: "tasks.css" }),
  "src/features/tasks/tasks.css": "",
  "src/features/tasks/badge.css": "",
  "src/features/tasks/config.ts": "",
  "src/features/tasks/plugin.ts": "",
  "src/features/tasks/steps/step.ts": "",
  "src/features/sessions/index.css": "",
  "src/features/sessions/sessions.css": "",
  "src/features/sessions/plugin.js": "",
  "src/features/sessions/view.ts": "",
  "src/orphans/worktree.css": "",
  "vendor/agents.css": "",
};

const dependencyRules = {
  default: "disallow",
  policies: [
    { allow: { to: { module: { origin: ["core", "external"] } } } },
    {
      from: { element: { type: "app" } },
      allow: { to: { element: { type: ["shared", "feature"] } } },
    },
    {
      from: { element: { type: ["shared", "feature"] } },
      allow: { to: { element: { type: "shared" } } },
    },
    {
      from: { element: { type: "feature" } },
      allow: {
        to: {
          element: {
            type: "feature",
            captured: { slice: "{{ from.element.captured.slice }}" },
          },
        },
      },
    },
    {
      from: { element: { types: "feature" } },
      allow: {
        to: { file: { categories: ["theme"] } },
        dependency: { nodeKind: "css-import" },
      },
    },
  ],
};

const reaches = (name: string) =>
  new RegExp(
    `type "shared".*type "feature".*"${name}"|"${name}".*type "feature"`,
    "s",
  );
const intoTasks = reaches("tasks");
const intoSessions = reaches("sessions");
const intoAnyFeature = /type "shared".*type "feature"/s;
const sessionsIntoTasks = /"sessions".*"tasks"/s;
const outsideElements = /does not belong to any known element/;
const intoTheApp = /type "app"/;
const noFile = /resolves to no file/;

let workspace = "";
let boundaries: Boundaries = { settings: {}, dependencies: null };

before(() => {
  workspace = mkdtempSync(join(tmpdir(), "verdikt-css-boundaries-"));
  for (const [relativePath, body] of Object.entries(fixture)) {
    const target = join(workspace, relativePath);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, body);
  }
  boundaries = {
    dependencies: dependencyRules,
    settings: {
      "import/resolver": { typescript: { project: "tsconfig.json" } },
      "boundaries/root-path": workspace,
      "boundaries/include": ["src/**/*.{ts,tsx,js,css}"],
      "boundaries/elements": [
        { type: "app", mode: "full", pattern: "src/*.{css,ts}" },
        { type: "shared", pattern: "src/{components,lib}" },
        { type: "feature", pattern: "src/features/*", capture: ["slice"] },
      ],
      "boundaries/files": [{ category: "theme", pattern: ["src/index.css"] }],
    },
  };
});

after(() => rmSync(workspace, { recursive: true, force: true }));

const lint = (sheet: string, css: string) =>
  cssBoundaryViolations(boundaries, join(workspace, sheet), css);

const accepted: [string, string, string][] = [
  [
    "a tasks sheet importing a sibling in its own slice",
    "src/features/tasks/tasks.css",
    '@import "./badge.css";',
  ],
  [
    "a sessions sheet importing a shared sheet",
    "src/features/sessions/sessions.css",
    '@import "../../components/card.css";',
  ],
  [
    "a shared sheet layering another shared sheet",
    SHELL,
    '@import "./card.css" layer(base);',
  ],
  [
    "a shared sheet layering a package sheet",
    SHELL,
    '@import "tailwindcss/utilities.css" layer(utilities);',
  ],
  [
    "the app sheet importing two slices and scanning the features folder",
    "src/index.css",
    '@source "./features";\n@import "./features/sessions/sessions.css";\n@import "./features/tasks/tasks.css";',
  ],
  [
    "a shared sheet excluding a slice from scanning",
    SHELL,
    '@source not "../features/tasks";',
  ],
  [
    "a shared sheet safelisting inline classes",
    SHELL,
    '@source inline("{focus:,}text-blue-{200,300}");',
  ],
  [
    "a package import with scanning turned off",
    SHELL,
    '@import "tailwindcss" source(none);',
  ],
  [
    "an import written only inside a comment",
    SHELL,
    '.agent { margin: 0; }\n/* @import "../features/tasks/tasks.css"; */',
  ],
  [
    "an at-rule written inside a content string",
    SHELL,
    '.flow::after { content: "@import \\"../features/tasks/tasks.css\\";"; }',
  ],
  [
    "the app sheet reaching a slice through the alias",
    "src/index.css",
    '@import "~/features/sessions/sessions.css";',
  ],
  [
    "bare urls that contain a quote character",
    SHELL,
    '@import "./card.css" supports(url(agent\'s.svg));\n.run { background: url(agent\'s.svg); }\n@import "./shell.css";',
  ],
  [
    "a shared folder whose package style stays shared while its main is a slice",
    "src/lib/theme.css",
    '@import "./toolkit";',
  ],
  [
    "a protocol-relative import, treated as external",
    SHELL,
    '@import "//static.verdikt.dev/base.css";',
  ],
  [
    "a slice sheet referencing the theme",
    "src/features/tasks/tasks.css",
    '@reference "../../index.css";',
  ],
  [
    "a sheet that sits outside the included tree",
    "vendor/agents.css",
    '@import "../src/features/tasks/tasks.css";',
  ],
];

const rejected: [string, string, string, RegExp, number?][] = [
  [
    "a shared sheet layering a slice sheet",
    SHELL,
    '@import "../features/tasks/tasks.css" layer(tasks);',
    intoTasks,
  ],
  [
    "a shared sheet importing a slice through a quoted url()",
    SHELL,
    '@import url("../features/tasks/tasks.css");',
    intoTasks,
  ],
  [
    "uppercase and mixed-case URL( spellings",
    SHELL,
    '@import Url(../features/sessions/sessions.css);\n@import URL("../features/tasks/tasks.css");',
    intoAnyFeature,
    2,
  ],
  [
    "an uppercase SOURCE( modifier rooted in a slice",
    SHELL,
    '@import "tailwindcss" SOURCE("../features/sessions");',
    intoSessions,
  ],
  [
    "an empty sheet in a folder that is not an element",
    "src/orphans/worktree.css",
    "",
    outsideElements,
  ],
  [
    "a root-absolute path taken from the vite root",
    SHELL,
    '@import "/src/features/tasks/tasks.css";',
    intoTasks,
  ],
  [
    "a shared sheet reaching a slice through the alias",
    SHELL,
    '@import "~/features/tasks/badge.css";',
    intoTasks,
  ],
  [
    "a slice folder resolved through its index sheet",
    SHELL,
    '@import "../features/sessions";',
    intoSessions,
  ],
  [
    "a slice folder resolved through its package style",
    SHELL,
    '@import "~/features/tasks/";',
    intoTasks,
  ],
  [
    "a slice plugin written in JavaScript",
    SHELL,
    '@plugin "../features/sessions/plugin.js";',
    intoSessions,
  ],
  [
    "a missing sheet inside a slice",
    SHELL,
    '@import "../features/tasks/deleted.css";',
    noFile,
  ],
  [
    "a plugin pointing at a folder whose package has both style and main",
    SHELL,
    '@plugin "../lib/toolkit";',
    intoSessions,
  ],
  [
    "an import of a folder whose package only declares main",
    "src/lib/theme.css",
    '@import "./relay";',
    intoTasks,
  ],
  [
    "a slice folder with neither package nor index",
    SHELL,
    '@import "../features/tasks/steps";',
    noFile,
  ],
  [
    "violations after an uppercase bare URL( holding a quote",
    SHELL,
    '@import "./card.css" supports(URL(x\'y));\n@import "../features/sessions/sessions.css";\n@import "../features/tasks/tasks.css";',
    intoAnyFeature,
    2,
  ],
  [
    "violations after a lowercase bare url( holding a quote",
    SHELL,
    '@import "./card.css" supports(url(x\'y));\n@import "../features/sessions/sessions.css";\n@import "../features/tasks/tasks.css";',
    intoAnyFeature,
    2,
  ],
  [
    "imports hidden behind escaped at-keywords",
    SHELL,
    '@imp\\ort "../features/sessions/sessions.css";\n@\\69mport "../features/tasks/tasks.css";\n@\\49 MPORT "../features/tasks/badge.css";',
    intoAnyFeature,
    3,
  ],
  [
    "a quoted path spelling its dots as hex escapes",
    SHELL,
    '@import "\\2e\\2e/features/tasks/tasks\\2e css";',
    intoTasks,
  ],
  [
    "escapes inside a bare url()",
    SHELL,
    "@import url(\\2e./feat\\ures/tasks/tasks.css);",
    intoTasks,
  ],
  [
    "escaped slashes in a source() modifier",
    SHELL,
    '@import "tailwindcss" source("..\\2f features\\/sessions");',
    intoSessions,
  ],
  [
    "a @reference to a slice sheet",
    SHELL,
    '@reference "../features/tasks/tasks.css";',
    intoTasks,
  ],
  [
    "a @source scan of a slice folder",
    SHELL,
    '@source "../features/sessions";',
    intoSessions,
  ],
  [
    "a @source glob inside a slice folder",
    SHELL,
    '@source "../features/tasks/**/*.ts";',
    intoTasks,
  ],
  [
    "a package import whose source() points into a slice",
    SHELL,
    '@import "tailwindcss" source("../features/tasks");',
    intoTasks,
  ],
  [
    "a slice plugin written in TypeScript",
    SHELL,
    '@plugin "../features/tasks/plugin.ts";',
    intoTasks,
  ],
  [
    "a slice @config file",
    SHELL,
    '@config "../features/tasks/config.ts";',
    intoTasks,
  ],
  [
    "a slice sheet importing an app sheet that is not the theme",
    "src/features/tasks/tasks.css",
    '@import "../../app.css";',
    intoTheApp,
  ],
  [
    "a shared sheet referencing the theme",
    SHELL,
    '@reference "../index.css";',
    intoTheApp,
  ],
  [
    "one slice importing another",
    "src/features/sessions/sessions.css",
    '@import "../tasks/tasks.css";',
    sessionsIntoTasks,
  ],
];

describe(RULE, () => {
  describe("stays silent on", () => {
    for (const [title, sheet, css] of accepted) {
      test(title, () => assert.deepEqual(lint(sheet, css), []));
    }
  });

  describe("reports", () => {
    for (const [title, sheet, css, expected, count = 1] of rejected) {
      test(title, () => {
        const violations = lint(sheet, css);
        assert.equal(
          violations.length,
          count,
          JSON.stringify(violations, null, 2),
        );
        for (const { message } of violations) assert.match(message, expected);
      });
    }

    const orderedPair: [string, string][] = [
      [
        "a brace glob spanning two slices",
        '@source "../features/{tasks,sessions}/*.css";',
      ],
      [
        "one scan reaching two slices, once each and alphabetically",
        '@source "../features";',
      ],
    ];
    for (const [title, css] of orderedPair) {
      test(title, () => {
        const messages = lint(SHELL, css).map(({ message }) => message);
        assert.equal(messages.length, 2);
        messages.forEach((message) => assert.match(message, intoAnyFeature));
        assert.match(messages[0] ?? "", /"sessions"/);
        assert.match(messages[1] ?? "", /"tasks"/);
      });
    }
  });

  describe("locates", () => {
    const placements: [string, string, [number, number]][] = [
      [
        "after a lone CR and a form feed",
        '.task { gap: 0; }\r\f@import "../features/tasks/tasks.css";',
        [3, 1],
      ],
      [
        "at the at sign of an indented rule",
        '.a {}\n.b {}\n  @import "../features/tasks/tasks.css";',
        [3, 3],
      ],
    ];
    for (const [title, css, position] of placements) {
      test(title, () => {
        const violations = lint(SHELL, css);
        assert.equal(violations.length, 1);
        const [violation] = violations;
        assert.ok(violation);
        assert.match(violation.message, intoTasks);
        assert.deepEqual([violation.line, violation.column], position);
      });
    }

    test("echoes the file argument and pins file-level reports to 1:1", () => {
      const sheet = join(workspace, "src/orphans/worktree.css");
      const [first] = cssBoundaryViolations(boundaries, sheet, "");
      assert.ok(first);
      assert.deepEqual(
        { file: first.file, line: first.line, column: first.column },
        { file: sheet, line: 1, column: 1 },
      );
    });
  });
});
