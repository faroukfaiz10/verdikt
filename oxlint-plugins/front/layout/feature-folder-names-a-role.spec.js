import { suite } from "../../kit/cases.js";
import { featureFolderNamesARole as rule } from "./feature-folder-names-a-role.js";
import { inCompanionApp, inWebApp, onWindows } from "./sample-paths.js";

const source = "export const agentCount = 3;";

suite(rule, {
  cwd: "/",
  accepts: [
    {
      title: "a queries file under api",
      file: inWebApp("features/tasks/api/tasks.queries.ts"),
      source,
    },
    {
      title: "a component under components",
      file: inWebApp("features/tasks/components/task-row.tsx"),
      source,
    },
    {
      title: "a component two levels below components",
      file: inWebApp("features/tasks/components/task-board/task-board.tsx"),
      source,
    },
    {
      title: "a hook under hooks",
      file: inWebApp("features/tasks/hooks/use-task-filter.ts"),
      source,
    },
    {
      title: "a module under lib",
      file: inWebApp("features/tasks/lib/rank-tasks.ts"),
      source,
    },
    {
      title: "a store under stores",
      file: inWebApp("features/tasks/stores/task-selection.store.ts"),
      source,
    },
    {
      title: "a container at the feature root",
      file: inWebApp("features/tasks/tasks.container.tsx"),
      source,
    },
    {
      title: "a module outside features",
      file: inWebApp("preferences/preferences.ts"),
      source,
    },
    {
      title: "a lib module in a checkout sitting below an outer feature folder",
      file: "/home/ada/src/features/sandbox/verdikt/apps/web/src/features/agents/lib/pick-agent.ts",
      source,
    },
    {
      title: "a Windows path to a module under lib",
      file: onWindows("features/agents/lib/pick-agent.ts"),
      source,
    },
  ],
  rejects: [
    {
      title: "a sub-feature folder in the web app",
      file: inWebApp("features/sessions/replay/replay-player.tsx"),
      source,
      problems: [
        {
          says: /`features\/sessions\/replay\/`, and `replay` names no role/,
          line: 1,
          column: 1,
        },
      ],
    },
    {
      title: "a file nested deeper below a sub-feature folder",
      file: inWebApp("features/sessions/replay/components/scrubber.tsx"),
      source,
      problems: [{ says: /`features\/sessions\/replay\/`/ }],
    },
    {
      title: "a catch-all model folder in the companion app",
      file: inCompanionApp("features/agents/model/agent.ts"),
      source,
      problems: [{ says: /`features\/agents\/model\/`/ }],
    },
    {
      title: "a singular folder that only looks like a role",
      file: inWebApp("features/flows/component/flow-step.tsx"),
      source,
      problems: [{ says: /zustand store in `stores\/`/ }],
    },
    {
      title: "a sub-feature folder in a checkout below an outer feature folder",
      file: "/home/ada/src/features/sandbox/verdikt/apps/web/src/features/agents/roster/roster.tsx",
      source,
      problems: [{ says: /`features\/agents\/roster\/`/ }],
    },
    {
      title: "a Windows path to a sub-feature folder",
      file: onWindows("features/worktrees/cleanup/prune.ts"),
      source,
      problems: [{ says: /`features\/worktrees\/cleanup\/`/ }],
    },
  ],
});
