import { suite } from "../../kit/cases.js";
import { routesEnterFeaturesThroughTheirContainer as rule } from "./routes-enter-features-through-their-container.js";
import { inCompanionApp, inWebApp, onWindows } from "./sample-paths.js";

const digsIn = (specifier) =>
  new RegExp(
    `^\`${specifier.replaceAll(".", "\\.")}\` digs into a feature's internals`,
  );

suite(rule, {
  cwd: "/",
  accepts: [
    {
      title: "a nested route importing a root container",
      file: inWebApp("routes/_signed-in/tasks/index.tsx"),
      source:
        'import { TasksContainer } from "~/features/tasks/tasks.container";',
    },
    {
      title: "a route importing a shared component",
      file: inWebApp("routes/tasks.tsx"),
      source: 'import { Badge } from "~/components/badge/badge";',
    },
    {
      title: "a route importing the router package",
      file: inWebApp("routes/tasks.tsx"),
      source: 'import { createFileRoute } from "@tanstack/react-router";',
    },
    {
      title: "the widget app importing a root container with its extension",
      file: inCompanionApp("widget-app.tsx"),
      source:
        'import { AgentsContainer } from "~/features/agents/agents.container.tsx";',
    },
    {
      title: "main importing a root container relatively",
      file: inCompanionApp("main.tsx"),
      source:
        'import { AgentsContainer } from "./features/agents/agents.container";',
    },
    {
      title: "a container importing its own feature's lib",
      file: inWebApp("features/tasks/tasks.container.tsx"),
      source: 'import { rankTasks } from "~/features/tasks/lib/rank-tasks";',
    },
    {
      title: "a route spec reaching into a feature",
      file: inWebApp("routes/_signed-in/tasks/index.spec.tsx"),
      source: 'import { rankTasks } from "~/features/tasks/lib/rank-tasks";',
    },
    {
      title: "a shared lib module reaching into a feature",
      file: inWebApp("lib/bridge.ts"),
      source: 'import { rankTasks } from "~/features/tasks/lib/rank-tasks";',
    },
    {
      title: "a route reaching a feature through a parent-relative path",
      file: inWebApp("routes/tasks.tsx"),
      source: 'import { rankTasks } from "../features/tasks/lib/rank-tasks";',
    },
    {
      title: "a route using a feature type in type position",
      file: inWebApp("routes/tasks.tsx"),
      source: 'export type Task = import("~/features/tasks/lib/task").Task;',
    },
  ],
  rejects: [
    {
      title: "a route importing a feature's lib",
      file: inWebApp("routes/tasks.tsx"),
      source: 'import { rankTasks } from "~/features/tasks/lib/rank-tasks";',
      problems: [
        {
          says: digsIn("~/features/tasks/lib/rank-tasks"),
          line: 1,
          column: 27,
        },
      ],
    },
    {
      title: "a deeper route importing a feature hook",
      file: inWebApp("routes/_signed-in/sessions/$sessionId/replay.tsx"),
      source:
        'import { useSession } from "~/features/sessions/hooks/use-session";',
      problems: [{ says: digsIn("~/features/sessions/hooks/use-session") }],
    },
    {
      title: "a route importing a feature type",
      file: inWebApp("routes/tasks.tsx"),
      source: 'import type { Task } from "~/features/tasks/lib/task";',
      problems: [{ says: digsIn("~/features/tasks/lib/task") }],
    },
    {
      title: "a route importing a container nested below the feature root",
      file: inWebApp("routes/tasks.tsx"),
      source:
        'import { TaskBoard } from "~/features/tasks/components/task-board/task-board.container";',
      problems: [
        {
          says: digsIn(
            "~/features/tasks/components/task-board/task-board.container",
          ),
        },
      ],
    },
    {
      title: "a route re-exporting a feature internal",
      file: inWebApp("routes/tasks.tsx"),
      source: 'export { rankTasks } from "~/features/tasks/lib/rank-tasks";',
      problems: [{ says: /`validateSearch` here or on a parent route/ }],
    },
    {
      title: "a route lazily importing a feature internal",
      file: inWebApp("routes/tasks.tsx"),
      source:
        'const LazyBoard = () => import("~/features/tasks/components/task-board");',
      problems: [{ says: digsIn("~/features/tasks/components/task-board") }],
    },
    {
      title: "the widget app importing a feature component",
      file: inCompanionApp("widget-app.tsx"),
      source:
        'import { AgentChip } from "~/features/agents/components/agent-chip";',
      problems: [{ says: digsIn("~/features/agents/components/agent-chip") }],
    },
    {
      title: "main importing a feature hook through the alias",
      file: inCompanionApp("main.tsx"),
      source: 'import { useAgent } from "~/features/agents/hooks/use-agent";',
      problems: [{ says: digsIn("~/features/agents/hooks/use-agent") }],
    },
    {
      title: "main importing a feature hook relatively",
      file: inCompanionApp("main.tsx"),
      source: 'import { useAgent } from "./features/agents/hooks/use-agent";',
      problems: [{ says: digsIn("./features/agents/hooks/use-agent") }],
    },
    {
      title: "a Windows path to a route importing a feature component",
      file: onWindows("routes/tasks.tsx"),
      source:
        'import { TaskBoard } from "~/features/tasks/components/task-board";',
      problems: [{ says: digsIn("~/features/tasks/components/task-board") }],
    },
    {
      title: "a route re-exporting a bare feature folder",
      file: inWebApp("routes/tasks.tsx"),
      source: 'export * from "~/features/tasks";',
      problems: [{ says: digsIn("~/features/tasks") }],
    },
    {
      title: "a route importing a container written with a .ts extension",
      file: inWebApp("routes/tasks.tsx"),
      source:
        'import { TasksContainer } from "~/features/tasks/tasks.container.ts";',
      problems: [{ says: digsIn("~/features/tasks/tasks.container.ts") }],
    },
  ],
});
