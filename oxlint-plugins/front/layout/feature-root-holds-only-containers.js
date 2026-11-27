import { segments } from "../../kit/paths.js";
import { reportOnWholeFile } from "../../kit/plugin.js";
import { readLintedPath } from "./linted-file.js";

export const featureRootHoldsOnlyContainers = {
  id: "feature-root-holds-only-containers",
  meta: {
    type: "problem",
    docs: {
      description:
        "Keep only `*.container.tsx` entry points directly at the root of a feature slice.",
    },
    schema: [],
  },
  create(context) {
    return reportOnWholeFile(
      context,
      explainStrayRootFile(readLintedPath(context)),
    );
  },
};

function explainStrayRootFile(path) {
  const [src, features, feature, file] = segments(path).slice(-4);
  if (file === undefined || src !== "src" || features !== "features")
    return null;
  if (file.endsWith(".container.tsx")) return null;
  return `\`features/${feature}/${file}\` lies at the top of a feature slice, where only \`*.container.tsx\` entry points belong so readers spot at once how the slice is entered. Relocate it, spec included, to the role folder it fits: backend calls belong in \`api/\`, DOM in \`components/\`, React state in \`hooks/\`, pure logic in \`lib/\`.`;
}
