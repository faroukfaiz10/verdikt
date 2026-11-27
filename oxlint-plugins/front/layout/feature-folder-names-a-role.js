import { afterLastSrc, segments } from "../../kit/paths.js";
import { reportOnWholeFile } from "../../kit/plugin.js";
import { readLintedPath } from "./linted-file.js";

const roleFolders = new Set(["api", "components", "hooks", "lib", "stores"]);

export const featureFolderNamesARole = {
  id: "feature-folder-names-a-role",
  meta: {
    type: "problem",
    docs: {
      description:
        "Require every folder directly under a feature slice to be one of the role folders.",
    },
    schema: [],
  },
  create(context) {
    return reportOnWholeFile(
      context,
      explainRolelessFolder(readLintedPath(context)),
    );
  },
};

function explainRolelessFolder(path) {
  const relative = afterLastSrc(path);
  if (relative === null) return null;
  const parts = segments(relative);
  if (parts[0] !== "features" || parts.length < 4) return null;
  const folder = parts[2];
  if (roleFolders.has(folder)) return null;
  return `This file lives in \`features/${parts[1]}/${folder}/\`, and \`${folder}\` names no role; folders right under a feature are limited to api, components, hooks, lib and stores. A folder named for a screen or nested slice smuggles a second slice in, and a grab-bag folder tells the reader nothing. Put backend code in \`api/\`, DOM in \`components/\`, React state in \`hooks/\`, pure logic in \`lib/\` and a zustand store in \`stores/\`, or hand the file to the \`features/<domain>/\` slice that owns it.`;
}
