import { segments } from "../../kit/paths.js";
import { reportOnWholeFile } from "../../kit/plugin.js";
import { readLintedPath } from "./linted-file.js";

const backendCallEndings = ["queries", "mutations"].flatMap((role) =>
  [".ts", ".spec.ts", ".spec.tsx"].map((tail) => `.${role}${tail}`),
);

export const apiFolderHoldsOnlyQueriesAndMutations = {
  id: "api-folder-holds-only-queries-and-mutations",
  meta: {
    type: "problem",
    docs: {
      description:
        "Restrict an `api/` folder to queries and mutations modules plus their specs.",
    },
    schema: [],
  },
  create(context) {
    return reportOnWholeFile(
      context,
      explainForeignApiFile(readLintedPath(context)),
    );
  },
};

function explainForeignApiFile(path) {
  const placement = locateInsideApiFolder(segments(path));
  if (placement === null) return null;
  const { folder, inside } = placement;
  if (inside.length === 1 && namesBackendCall(inside[0])) return null;
  const label = [...folder, ...inside].join("/");
  return `\`${label}\` is misplaced: an \`api/\` folder accepts nothing but \`*.queries.ts\`, \`*.mutations.ts\` and the specs beside them, so every backend read or write can be located by suffix. Code that talks to the backend should merge into the queries or mutations file relying on it, or take a name describing the request it makes. Anything else goes to \`lib/\` when it is pure logic, \`hooks/\` when it holds React state, \`components/\` when it renders DOM.`;
}

function locateInsideApiFolder(parts) {
  for (let srcIndex = 0; srcIndex < parts.length; srcIndex += 1) {
    if (parts[srcIndex] !== "src") continue;
    const apiIndex = findApiFolderAfterSrc(parts, srcIndex);
    if (apiIndex !== -1) {
      return {
        folder: parts.slice(srcIndex + 1, apiIndex + 1),
        inside: parts.slice(apiIndex + 1),
      };
    }
  }
  return null;
}

function findApiFolderAfterSrc(parts, srcIndex) {
  const deepestFolder = parts.length - 2;
  const next = srcIndex + 1;
  if (parts[next] === "api") return next <= deepestFolder ? next : -1;
  if (parts[next] !== "features") return -1;
  for (let index = next + 2; index <= deepestFolder; index += 1) {
    if (parts[index] === "api") return index;
  }
  return -1;
}

function namesBackendCall(fileName) {
  return backendCallEndings.some(
    (ending) => fileName.length > ending.length && fileName.endsWith(ending),
  );
}
