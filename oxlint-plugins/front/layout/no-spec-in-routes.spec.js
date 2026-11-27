import { suite } from "../../kit/cases.js";
import { noSpecInRoutes as rule } from "./no-spec-in-routes.js";
import { inWebApp, onWindows } from "./sample-paths.js";

const source = "export const value = 1;";
const says = /reads every file under `src\/routes\/` as a route/;

suite(rule, {
  cwd: "/",
  accepts: [
    {
      title: "a route file",
      file: inWebApp("routes/tasks.$taskId.tsx"),
      source,
    },
    {
      title: "a spec next to a feature container",
      file: inWebApp("features/tasks/task-board.container.spec.tsx"),
      source,
    },
    {
      title: "a spec in a lib folder",
      file: inWebApp("lib/route-search.spec.ts"),
      source,
    },
  ],
  rejects: [
    {
      title: "a spec beside a route",
      file: inWebApp("routes/tasks.$taskId.spec.tsx"),
      source,
      problems: [{ says }],
    },
    {
      title: "a test file in a nested route folder",
      file: inWebApp("routes/settings/account.test.ts"),
      source,
      problems: [{ says }],
    },
    {
      title: "a spec under routes on Windows",
      file: onWindows("routes/index.spec.tsx"),
      source,
      problems: [{ says }],
    },
  ],
});
