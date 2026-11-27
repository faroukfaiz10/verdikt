import { suite } from "../../kit/cases.js";
import { noComments } from "./no-comments.js";

const strayComment = /fall out of step with the code/;
const noReason = /A suppression with no reason/;

suite(noComments, {
  accepts: [
    {
      title: "a worktree helper written without any comment",
      file: "packages/host/src/worktrees/prune.ts",
      source:
        "export const staleWorktrees = worktrees.filter((tree) => tree.lastCheckout < cutoff);",
    },
    {
      title: "an expected type error flagged above an agent lookup",
      file: "packages/host/src/agents/registry.ts",
      source:
        "// @ts-expect-error the registry is typed per runtime\nconst runtime: AgentRuntime = registry.lookup(agentId);",
    },
    {
      title: "a whole session fixture opted out of type checks",
      file: "packages/host/src/sessions/fixture.ts",
      source:
        "// @ts-nocheck\nexport const sessionFixture = loadSession('replay');",
    },
    {
      title: "a next-line oxlint directive above a flow trace",
      file: "packages/host/src/flows/trace.ts",
      source:
        "// oxlint-disable-next-line no-console -- the trace goes to the terminal\nconsole.debug(flowTrace);",
    },
    {
      title: "an eslint directive written as a block",
      file: "packages/host/src/artefacts/catalogue.ts",
      source:
        "/* eslint-disable max-lines -- generated once from the catalogue */\nexport const artefactKinds = ['patch', 'log', 'diff'];",
    },
    {
      title: "a single-consumer opt-out with its reason",
      file: "packages/core/src/libs/agent-queue.ts",
      source:
        "// single-consumer-lib-disable -- only the agent runner pulls from this queue\nexport const queueDepth = 8;",
    },
    {
      title: "a triple-slash reference to client types",
      file: "apps/web/src/env.ts",
      source:
        '/// <reference types="vite/client" />\nexport const relayUrl = import.meta.env.VITE_RELAY_URL;',
    },
    {
      title: "a triple-slash path reference with no space after the slashes",
      file: "apps/desktop/src/bridge.ts",
      source:
        '///<reference path="./session-bridge.d.ts" />\nexport const bridgePort = 4417;',
    },
    {
      title: "a command line entry that starts with a shebang",
      file: "packages/host/bin/verdikt.js",
      source:
        "#!/usr/bin/env node\nprocess.exitCode = await launchAgent(process.argv);",
    },
    {
      title: "a JSDoc block that only carries an expected error",
      file: "packages/host/src/tasks/priority.ts",
      source: "/** @ts-expect-error */\nconst priority: number = task.label;",
    },
    {
      title: "a generated route tree with a prose banner",
      file: "apps/web/src/routeTree.gen.ts",
      source:
        "// this tree is rebuilt on every dev start\nexport const routeTree = rootRoute.addChildren([sessionsRoute]);",
    },
    {
      title: "a generated client module with an mjs extension",
      file: "packages/host/src/flows/client.gen.mjs",
      source: "// emitted from the flow schema\nexport const flowClient = {};",
    },
    {
      title: "a declaration file documenting an injected global",
      file: "apps/desktop/src/types/preload.d.ts",
      source:
        "/** The bridge the preload script exposes to sessions. */\ndeclare const sessionBridge: { open(id: string): void };",
    },
  ],
  rejects: [
    {
      title: "an oxlint suppression with no reason",
      file: "packages/host/src/flows/trace.ts",
      source:
        "// oxlint-disable-next-line no-console\nconsole.debug(flowTrace);",
      problems: [{ says: noReason }],
    },
    {
      title: "an eslint suppression as a block with no reason",
      file: "packages/host/src/artefacts/catalogue.ts",
      source:
        "/* eslint-disable max-lines */\nexport const artefactKinds = ['patch'];",
      problems: [{ says: noReason }],
    },
    {
      title: "a suppression whose dashes hold no reason",
      file: "packages/host/src/flows/trace.ts",
      source:
        "// oxlint-disable-next-line no-console --\nconsole.debug(flowTrace);",
      problems: [{ says: noReason }],
    },
    {
      title: "a single-consumer opt-out with no reason",
      file: "packages/core/src/libs/agent-queue.ts",
      source: "// single-consumer-lib-disable\nexport const queueDepth = 8;",
      problems: [{ says: noReason }],
    },
    {
      title: "a prose note above a task assignment",
      file: "packages/host/src/tasks/assign.ts",
      source:
        "// pick the least busy agent\nconst assignee = pickAgent(idleAgents);",
      problems: [{ says: strayComment, line: 1, column: 1 }],
    },
    {
      title: "a block note about a session limit",
      file: "packages/host/src/sessions/limits.ts",
      source:
        "/* mirrors the relay quota */\nexport const maxOpenSessions = 12;",
      problems: 1,
    },
    {
      title: "a JSDoc block describing an artefact helper",
      file: "packages/host/src/artefacts/size.ts",
      source:
        "/**\n * Gives the size of an artefact in kilobytes.\n * @param bytes the raw size\n */\nexport function artefactKilobytes(bytes: number) { return bytes / 1024; }",
      problems: 1,
    },
    {
      title: "a trailing remark after a retry budget",
      file: "packages/host/src/flows/retry.ts",
      source: "const flowRetries = 4; // enough for flaky worktrees\n",
      problems: [{ says: strayComment, line: 1, column: 24 }],
    },
    {
      title: "a sentence that opens with the word eslint",
      file: "apps/web/src/features/comments/thread.ts",
      source:
        "// eslint rules for threads live in the web config\nexport const threadDepth = 3;",
      problems: 1,
    },
    {
      title: "a directive buried after other words",
      file: "packages/host/src/agents/heartbeat.ts",
      source:
        "// later: oxlint-disable this once agents report\nexport const heartbeatMs = 5000;",
      problems: 1,
    },
    {
      title: "an oxlint enable comment",
      file: "packages/host/src/agents/logger.ts",
      source:
        "// oxlint-enable no-console\nexport const agentLogLevel = 'info';",
      problems: 1,
    },
    {
      title: "a ts-ignore above a mistyped worktree path",
      file: "packages/host/src/worktrees/path.ts",
      source: "// @ts-ignore\nconst worktreeRoot: number = '/var/worktrees';",
      problems: 1,
    },
    {
      title: "a multi-line JSDoc whose directive sits on its second line",
      file: "packages/host/src/sessions/resume.ts",
      source:
        "/**\n * @ts-expect-error\n */\nconst resumedAt: number = session.startedLabel;",
      problems: 1,
    },
    {
      title: "a comment inside a JSX expression",
      file: "apps/web/src/features/sessions/session-header.tsx",
      source:
        "export const SessionHeader = () => <header>{/* agent avatar goes here */}</header>;",
      problems: 1,
    },
    {
      title: "a reference written with four slashes",
      file: "apps/web/src/globals.ts",
      source:
        '//// <reference types="node" />\nexport const flowTimeoutMs = 90000;',
      problems: 1,
    },
    {
      title: "two notes in one flow file",
      file: "packages/host/src/flows/steps.ts",
      source:
        "// first the checkout\nconst checkoutStep = 1;\n/* then the agent run */\nconst agentStep = 2;",
      problems: [
        { says: strayComment, line: 1 },
        { says: strayComment, line: 3 },
      ],
    },
  ],
});
