import { hasFolder, segments } from "../../kit/paths.js";
import { reportOnWholeFile } from "../../kit/plugin.js";
import { readLintedPath } from "./linted-file.js";

const SPEC_NAME = /\.(?:spec|test)\.[cm]?[jt]sx?$/;

export const noSpecInRoutes = {
  id: "no-spec-in-routes",
  meta: {
    type: "problem",
    docs: {
      description:
        "Forbid a spec under src/routes, which the route generator reads as a route.",
    },
    schema: [],
  },
  create(context) {
    const path = readLintedPath(context);
    const fileName = segments(path).at(-1) ?? "";
    if (!hasFolder(path, "src/routes") || !SPEC_NAME.test(fileName)) return {};
    return reportOnWholeFile(
      context,
      "The TanStack Router generator reads every file under `src/routes/` as a route, so a spec here becomes a route of the app. Test the container this route renders, next to it in its feature, or move the logic the route holds into `~/lib` and test it there.",
    );
  },
};
