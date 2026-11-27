import { hasFolder, toPosix } from "../../kit/paths.js";

const tanstackPackage = "@tanstack/react-query";
const tanstackDataHooks = new Set([
  "useQuery",
  "useQueries",
  "useInfiniteQuery",
  "useSuspenseQuery",
  "useSuspenseQueries",
  "useSuspenseInfiniteQuery",
  "useMutation",
]);
const generatedEntryStart = "@repo/sdk-";
const generatedEntryEnd = "/react-query";
const dataLayerEndings = [".queries.ts", ".mutations.ts", ".container.tsx"];

export const noDirectQueryHooks = {
  id: "no-direct-query-hooks",
  meta: {
    type: "problem",
    docs: {
      description:
        "Keep TanStack Query and generated SDK hooks inside containers and api/ query or mutation wrappers.",
    },
    schema: [],
  },
  create(context) {
    if (belongsToDataLayer(toPosix(context.filename ?? ""))) return {};
    const namespaceKinds = new Map();
    const pendingAccesses = [];
    return {
      ImportDeclaration(declaration) {
        if (declaration.importKind === "type") return;
        const kind = classifyHookSource(declaration.source.value);
        if (kind === null) return;
        for (const specifier of declaration.specifiers) {
          if (specifier.type === "ImportNamespaceSpecifier") {
            namespaceKinds.set(specifier.local.name, kind);
          } else if (
            specifier.type === "ImportSpecifier" &&
            specifier.importKind !== "type"
          ) {
            const hook = readImportedName(specifier.imported);
            if (isDataHook(kind, hook))
              reportDataHook(context, specifier, hook);
          }
        }
      },
      MemberExpression(access) {
        if (
          !access.computed &&
          access.object.type === "Identifier" &&
          access.property.type === "Identifier"
        ) {
          pendingAccesses.push(access);
        }
      },
      "Program:exit"() {
        for (const access of pendingAccesses) {
          const kind = namespaceKinds.get(access.object.name);
          const hook = access.property.name;
          if (kind !== undefined && isDataHook(kind, hook)) {
            reportDataHook(context, access, hook);
          }
        }
      },
    };
  },
};

function belongsToDataLayer(path) {
  return (
    hasFolder(path, "api") ||
    dataLayerEndings.some((ending) => path.endsWith(ending))
  );
}

function classifyHookSource(source) {
  if (source === tanstackPackage) return "tanstack";
  if (isGeneratedReactQueryEntry(source)) return "generated";
  return null;
}

function isGeneratedReactQueryEntry(source) {
  if (
    typeof source !== "string" ||
    !source.startsWith(generatedEntryStart) ||
    !source.endsWith(generatedEntryEnd)
  ) {
    return false;
  }
  const sdkName = source.slice(
    generatedEntryStart.length,
    source.length - generatedEntryEnd.length,
  );
  return sdkName !== "" && !sdkName.includes("/");
}

function isDataHook(kind, name) {
  if (kind === "tanstack") return tanstackDataHooks.has(name);
  const fourth = name.charAt(3);
  return name.startsWith("use") && fourth >= "A" && fourth <= "Z";
}

function readImportedName(imported) {
  return imported.type === "Identifier"
    ? imported.name
    : String(imported.value);
}

function reportDataHook(context, node, hook) {
  context.report({
    node,
    message: `${hook} is called from a file other than a container or an api/ wrapper, so this file does its own fetching and nobody else can share, cache or mock that SDK call. Call it in the slice's container and hand the result down through props, or put it behind a hook living in a \`*.queries.ts\` or \`*.mutations.ts\` file under \`api/\`. A hook that several features share lives in \`apps/web/src/api/<name>.queries.ts\`.`,
  });
}
