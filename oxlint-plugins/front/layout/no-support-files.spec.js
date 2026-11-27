import { suite } from "../../kit/cases.js";
import { noSupportFiles as rule } from "./no-support-files.js";
import { inWebApp, onWindows } from "./sample-paths.js";

const source = "export const idleAgents = [];";
const webRoot = "/work/verdikt/apps/web";
const says = {
  storybook: /Storybook configuration has no place here/,
  designSync: /Leftover design-sync output/,
  story: /Stories no longer run/,
  mocksFolder: /Files under `__mocks__`/,
  fixture: /Fixture, mock and stubs suffixes/,
  helper: /Test-helper suffixes/,
  harness: /A harness is a page/,
  stubAdvice: /in a `\*\.stub\.ts` file that only specs load/,
  stubImport: /is a stub, and this file is not a test/,
};

suite(rule, {
  cwd: "/",
  accepts: [
    {
      title: "a component under a feature's components",
      file: inWebApp("features/comments/components/comment-bubble.tsx"),
      source,
    },
    {
      title: "a spec under a feature's components",
      file: inWebApp("features/comments/components/comment-bubble.spec.tsx"),
      source,
    },
    {
      title: "a module whose name ends with a dashed test-helpers",
      file: inWebApp("features/agents/lib/split-test-helpers.ts"),
      source,
    },
    {
      title: "the vitest setup file",
      file: `${webRoot}/vitest.setup.ts`,
      source,
    },
    {
      title: "a stub module",
      file: inWebApp("features/agents/lib/agents.stub.ts"),
      source,
    },
    {
      title: "a stub written in tsx",
      file: inWebApp("features/agents/components/agents.stub.tsx"),
      source,
    },
    {
      title: "a spec importing a stub through the app alias",
      file: inWebApp("features/agents/components/agent-card.spec.tsx"),
      source: 'import { idleAgent } from "~/features/agents/lib/agents.stub";',
    },
    {
      title: "a test file importing a stub with its extension",
      file: inWebApp("features/agents/lib/rank-agents.test.ts"),
      source: 'import { idleAgent } from "./agents.stub.ts";',
    },
    {
      title: "a stub re-exporting another stub",
      file: inWebApp("features/agents/lib/sessions.stub.ts"),
      source: 'export { idleAgent } from "./agents.stub";',
    },
    {
      title: "the vitest setup loading a stub for its side effects",
      file: `${webRoot}/vitest.setup.ts`,
      source: 'import "./src/features/agents/lib/agents.stub";',
    },
    {
      title: "a production module importing a dashed stub module",
      file: inWebApp("dev/start-dev.ts"),
      source: 'import { fakeRunner } from "./agent-runner-stub";',
    },
    {
      title: "a production module re-exporting a dashed stub module",
      file: inWebApp("dev/index.ts"),
      source: 'export * from "./worktree-feed-stub.ts";',
    },
    {
      title: "a component whose name contains history",
      file: inWebApp("features/sessions/components/session-history.tsx"),
      source,
    },
    {
      title: "a production module with a dash before stub",
      file: inWebApp("dev/agent-runner-stub.ts"),
      source,
    },
    {
      title: "a dev module with a dash before stub",
      file: inWebApp("dev/worktree-feed-stub.ts"),
      source,
    },
    {
      title: "a module whose name starts with mock-",
      file: inWebApp("features/agents/lib/mock-runner.ts"),
      source,
    },
    {
      title: "a module whose name starts with fixture-",
      file: inWebApp("features/agents/lib/fixture-loader.ts"),
      source,
    },
    {
      title: "a file in a storybook folder without the dot",
      file: `${webRoot}/storybook/preview.ts`,
      source,
    },
    {
      title: "a file in a mocks folder without underscores",
      file: inWebApp("features/agents/lib/mocks/runner.ts"),
      source,
    },
    {
      title: "a Windows path to a plain module",
      file: onWindows("features/agents/lib/rank-agents.ts"),
      source,
    },
    {
      title: "a dynamic import whose target is not a literal",
      file: inWebApp("dev/start-dev.ts"),
      source: "const target = './agents.stub'; import(target);",
    },
  ],
  rejects: [
    {
      title: "a stories file",
      file: inWebApp("features/comments/components/comment-bubble.stories.tsx"),
      source,
      problems: [{ says: says.story, line: 1, column: 1 }],
    },
    {
      title: "a story file",
      file: inWebApp("features/comments/components/comment-bubble.story.tsx"),
      source,
      problems: [{ says: says.story }],
    },
    {
      title: "a file under the app's .storybook folder",
      file: `${webRoot}/.storybook/main.ts`,
      source,
      problems: [{ says: says.storybook }],
    },
    {
      title: "a file under the app's .design-sync folder",
      file: `${webRoot}/.design-sync/palette.ts`,
      source,
      problems: [{ says: says.designSync }],
    },
    ...[
      "agents.stubs.ts",
      "agents.fixture.ts",
      "agents.fixtures.ts",
      "agents.fixtures.tsx",
      "runner.mock.ts",
      "runner.mocks.ts",
    ].map((fileName) => ({
      title: `a test data file named ${fileName}`,
      file: inWebApp(`features/agents/lib/${fileName}`),
      source,
      problems: [
        {
          says: new RegExp(
            `${says.fixture.source}[^]*${says.stubAdvice.source}`,
          ),
        },
      ],
    })),
    {
      title: "a module inside a __mocks__ folder",
      file: inWebApp("features/agents/lib/__mocks__/runner.ts"),
      source,
      problems: [
        {
          says: new RegExp(
            `${says.mocksFolder.source}[^]*${says.stubAdvice.source}`,
          ),
        },
      ],
    },
    ...[
      "render-session.test-helpers.ts",
      "render-session.test-helpers.tsx",
      "render-session.test-utils.ts",
      "seed-tasks.test-data.ts",
    ].map((fileName) => ({
      title: `a test helper named ${fileName}`,
      file: inWebApp(`features/sessions/lib/${fileName}`),
      source,
      problems: [
        {
          says: new RegExp(
            `${says.helper.source}[^]*${says.stubAdvice.source}`,
          ),
        },
      ],
    })),
    {
      title: "a harness with a dotted suffix",
      file: inWebApp("features/flows/lib/flow-editor.harness.ts"),
      source,
      problems: [
        {
          says: new RegExp(
            `${says.harness.source}[^]*${says.stubAdvice.source}`,
          ),
        },
      ],
    },
    {
      title: "a harness with a dashed suffix",
      file: inWebApp("features/flows/lib/flow-editor-harness.ts"),
      source,
      problems: [{ says: says.harness }],
    },
    {
      title: "a Windows path to a fixtures file",
      file: onWindows("features/agents/lib/agents.fixtures.ts"),
      source,
      problems: [{ says: says.fixture }],
    },
    {
      title: "a component importing a stub without extension",
      file: inWebApp("features/agents/components/agent-card.tsx"),
      source:
        'import { idleAgent } from "../lib/agents.stub";\nexport const AgentCard = () => <p>{idleAgent.name}</p>;',
      problems: [
        { says: /`\.\.\/lib\/agents\.stub` is a stub/, line: 1, column: 27 },
      ],
    },
    {
      title: "a production module importing a stub with its extension",
      file: inWebApp("features/agents/lib/roster.ts"),
      source: 'import { idleAgent } from "./agents.stub.ts";',
      problems: [{ says: says.stubImport }],
    },
    {
      title: "a production module loading a stub lazily",
      file: inWebApp("features/agents/lib/roster.ts"),
      source: 'export const loadAgents = () => import("./agents.stub");',
      problems: [{ says: says.stubImport }],
    },
    {
      title: "a production module re-exporting names from a stub",
      file: inWebApp("features/agents/lib/roster.ts"),
      source: 'export { idleAgent } from "./agents.stub";',
      problems: [{ says: says.stubImport }],
    },
    {
      title: "a production module re-exporting a whole stub",
      file: inWebApp("features/agents/lib/roster.ts"),
      source: 'export * from "./agents.stub.mjs";',
      problems: [{ says: says.stubImport }],
    },
    {
      title: "a production module reading a stub type in type position",
      file: inWebApp("features/agents/lib/roster.ts"),
      source: 'export type Agent = import("./agents.stub").Agent;',
      problems: [{ says: says.stubImport }],
    },
    {
      title: "three stub imports of different kinds in one module",
      file: inWebApp("features/agents/lib/roster.ts"),
      source:
        'import "./runner.stub";\nimport type { Task } from "./tasks.stub.ts";\nexport * as flows from "./flows.stub.cts";',
      problems: [
        { says: says.stubImport, line: 1, column: 8 },
        { says: says.stubImport, line: 2, column: 27 },
        { says: says.stubImport, line: 3, column: 24 },
      ],
    },
    {
      title: "a fixtures file that also imports a stub",
      file: inWebApp("features/agents/lib/roster.fixtures.ts"),
      source: 'import { idleAgent } from "./agents.stub";',
      problems: [{ says: says.fixture }, { says: says.stubImport }],
    },
  ],
});
