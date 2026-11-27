import { suite } from "../../kit/cases.js";
import { apiFolderHoldsOnlyQueriesAndMutations as rule } from "./api-folder-holds-only-queries-and-mutations.js";
import { inCompanionApp, inWebApp, onWindows } from "./sample-paths.js";

const source = "export const useArtefacts = () => [];";
const misplaced = /is misplaced: an `api\/` folder/;

suite(rule, {
  cwd: "/",
  accepts: [
    {
      title: "a queries file in a web feature's api folder",
      file: inWebApp("features/artefacts/api/artefacts.queries.ts"),
      source,
    },
    {
      title: "a mutations file in a web feature's api folder",
      file: inWebApp("features/artefacts/api/artefacts.mutations.ts"),
      source,
    },
    {
      title: "a queries file in a companion feature's api folder",
      file: inCompanionApp("features/sessions/api/sessions.queries.ts"),
      source,
    },
    {
      title: "a queries spec",
      file: inWebApp("features/artefacts/api/artefacts.queries.spec.ts"),
      source,
    },
    {
      title: "a queries spec written in tsx",
      file: inWebApp("features/artefacts/api/artefacts.queries.spec.tsx"),
      source,
    },
    {
      title: "a mutations spec",
      file: inWebApp("features/artefacts/api/artefacts.mutations.spec.ts"),
      source,
    },
    {
      title: "a mutations spec written in tsx",
      file: inWebApp("features/artefacts/api/artefacts.mutations.spec.tsx"),
      source,
    },
    {
      title: "a queries file in a nested feature's api folder",
      file: inWebApp("features/flows/steps/api/flow-steps.queries.ts"),
      source,
    },
    {
      title: "a module under a feature's lib folder",
      file: inWebApp("features/artefacts/lib/artefact-size.ts"),
      source,
    },
    {
      title: "a queries file in the web app's shared api folder",
      file: inWebApp("api/agents.queries.ts"),
      source,
    },
    {
      title: "a mutations file in the companion's shared api folder",
      file: inCompanionApp("api/comments.mutations.ts"),
      source,
    },
    {
      title: "a queries spec in the shared api folder",
      file: inWebApp("api/agents.queries.spec.ts"),
      source,
    },
    {
      title: "a module in an api folder nested under shared lib",
      file: inWebApp("lib/api/http-client.ts"),
      source,
    },
    {
      title: "a Windows path to a feature queries file",
      file: onWindows("features/tasks/api/tasks.queries.ts"),
      source,
    },
  ],
  rejects: [
    {
      title: "a plain module in a companion feature's api folder",
      file: inCompanionApp("features/sessions/api/session-keys.ts"),
      source,
      problems: [
        {
          says: /`features\/sessions\/api\/session-keys\.ts` is misplaced/,
          line: 1,
          column: 1,
        },
      ],
    },
    {
      title: "the spec of a plain module in api",
      file: inWebApp("features/artefacts/api/artefact-keys.spec.ts"),
      source,
      problems: [{ says: misplaced }],
    },
    {
      title: "a component in a web feature's api folder",
      file: inWebApp("features/artefacts/api/artefact-badge.tsx"),
      source,
      problems: [{ says: /`features\/artefacts\/api\/artefact-badge\.tsx`/ }],
    },
    {
      title: "a queries file written in tsx",
      file: inWebApp("features/artefacts/api/artefacts.queries.tsx"),
      source,
      problems: 1,
    },
    {
      title: "a mutations file written in tsx",
      file: inWebApp("features/artefacts/api/artefacts.mutations.tsx"),
      source,
      problems: 1,
    },
    {
      title: "a well-named queries file inside a subfolder of a feature's api",
      file: inWebApp("features/artefacts/api/reads/artefacts.queries.ts"),
      source,
      problems: [
        { says: /`features\/artefacts\/api\/reads\/artefacts\.queries\.ts`/ },
      ],
    },
    {
      title: "a plain module in the web app's shared api folder",
      file: inWebApp("api/request-id.ts"),
      source,
      problems: [{ says: /`api\/request-id\.ts` is misplaced/ }],
    },
    {
      title: "a component in the companion's shared api folder",
      file: inCompanionApp("api/agent-avatar.tsx"),
      source,
      problems: [{ says: /`api\/agent-avatar\.tsx`/ }],
    },
    {
      title: "a well-named queries file inside a subfolder of the shared api",
      file: inWebApp("api/agents/agents.queries.ts"),
      source,
      problems: [{ says: /`api\/agents\/agents\.queries\.ts`/ }],
    },
    {
      title: "a Windows path to a plain module in the shared api folder",
      file: onWindows("api/request-id.ts"),
      source,
      problems: [{ says: /`api\/request-id\.ts`/ }],
    },
    {
      title: "a Windows path to a plain module in a feature's api folder",
      file: onWindows("features/tasks/api/task-keys.ts"),
      source,
      problems: [{ says: /`features\/tasks\/api\/task-keys\.ts`/ }],
    },
  ],
});
