import { suite } from "../../kit/cases.js";
import { featureRootHoldsOnlyContainers as rule } from "./feature-root-holds-only-containers.js";
import { inCompanionApp, inWebApp, onWindows } from "./sample-paths.js";

const source = "export const label = 'session';";
const strayRootFile = /lies at the top of a feature slice/;

suite(rule, {
  cwd: "/",
  accepts: [
    {
      title: "a container at the web app's feature root",
      file: inWebApp("features/sessions/sessions.container.tsx"),
      source,
    },
    {
      title: "a container at a companion feature root",
      file: inCompanionApp("features/worktrees/worktrees.container.tsx"),
      source,
    },
    {
      title: "a second container with its own stem in the same feature",
      file: inWebApp("features/sessions/session-replay.container.tsx"),
      source,
    },
    {
      title: "a component inside the feature's components folder",
      file: inWebApp("features/sessions/components/session-row.tsx"),
      source,
    },
    {
      title: "a module inside the feature's lib folder",
      file: inWebApp("features/sessions/lib/order-sessions.ts"),
      source,
    },
    {
      title: "a spec inside the feature's lib folder",
      file: inWebApp("features/sessions/lib/order-sessions.spec.ts"),
      source,
    },
    {
      title: "a file inside a nested folder of the feature",
      file: inWebApp("features/sessions/timeline/timeline-entry.tsx"),
      source,
    },
    {
      title: "a shared module outside any feature",
      file: inWebApp("lib/format-duration.ts"),
      source,
    },
    {
      title: "a Windows path to a feature-root container",
      file: onWindows("features/tasks/tasks.container.tsx"),
      source,
    },
  ],
  rejects: [
    {
      title: "a plain module at a web feature root",
      file: inWebApp("features/sessions/session-status.ts"),
      source,
      problems: [
        {
          says: /`features\/sessions\/session-status\.ts` lies at the top/,
          line: 1,
          column: 1,
        },
      ],
    },
    {
      title: "a component at a feature root",
      file: inWebApp("features/tasks/task-card.tsx"),
      source,
      problems: [{ says: strayRootFile }],
    },
    {
      title: "a spec at a feature root",
      file: inWebApp("features/tasks/task-card.spec.ts"),
      source,
      problems: [{ says: /`api\/`, DOM in `components\/`/ }],
    },
    {
      title: "a module at a companion feature root",
      file: inCompanionApp("features/agents/agent-roster.ts"),
      source,
      problems: [{ says: /`features\/agents\/agent-roster\.ts`/ }],
    },
    {
      title: "the spec of a container at a feature root",
      file: inWebApp("features/flows/flows.container.spec.tsx"),
      source,
      problems: 1,
    },
    {
      title: "a container written as a .ts file",
      file: inWebApp("features/flows/flows.container.ts"),
      source,
      problems: 1,
    },
    {
      title: "a Windows path to a module at a feature root",
      file: onWindows("features/comments/comment-thread.ts"),
      source,
      problems: [{ says: /`features\/comments\/comment-thread\.ts`/ }],
    },
  ],
});
