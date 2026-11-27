import { hasFolder, segments } from "../../kit/paths.js";
import { readLintedPath, watchModuleSpecifiers } from "./linted-file.js";

const entryFileNames = new Set([
  "main.ts",
  "main.tsx",
  "widget-app.ts",
  "widget-app.tsx",
]);
const testFileEndings = [".spec.ts", ".spec.tsx", ".test.ts", ".test.tsx"];
const featurePrefixes = ["~/features/", "./features/"];

export const routesEnterFeaturesThroughTheirContainer = {
  id: "routes-enter-features-through-their-container",
  meta: {
    type: "problem",
    docs: {
      description:
        "Let routes and app entry files import a feature only through its root container.",
    },
    schema: [],
  },
  create(context) {
    const path = readLintedPath(context);
    if (!isRouteOrEntryFile(path)) return {};
    return watchModuleSpecifiers((literal) => {
      if (reachesPastRootContainer(literal.value)) {
        reportFeatureInternalImport(context, literal);
      }
    });
  },
};

function isRouteOrEntryFile(path) {
  const parts = segments(path);
  const fileName = parts.at(-1) ?? "";
  if (testFileEndings.some((ending) => fileName.endsWith(ending))) return false;
  if (hasFolder(path, "src/routes")) {
    return fileName.endsWith(".ts") || fileName.endsWith(".tsx");
  }
  return parts.at(-2) === "src" && entryFileNames.has(fileName);
}

function reachesPastRootContainer(specifier) {
  const prefix = featurePrefixes.find((candidate) =>
    specifier.startsWith(candidate),
  );
  if (prefix === undefined) return false;
  return !namesRootContainer(specifier.slice(prefix.length).split("/"));
}

function namesRootContainer(parts) {
  if (parts.length !== 2 || parts[0] === "") return false;
  const file = parts[1].endsWith(".tsx") ? parts[1].slice(0, -4) : parts[1];
  return file.endsWith(".container") && file.length > ".container".length;
}

function reportFeatureInternalImport(context, literal) {
  context.report({
    node: literal,
    message: `\`${literal.value}\` digs into a feature's internals, yet routes and entry files are limited to importing a slice's root container. Any deeper import couples this route to how the slice is built inside. Render the owning container instead, put a search schema in \`validateSearch\` here or on a parent route, and lift code used across several features or routes into \`~/lib\`, \`~/hooks\`, \`~/components\` or \`~/api\`.`,
  });
}
