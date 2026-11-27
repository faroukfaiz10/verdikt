import { hasFolder, toPosix } from "../../kit/paths.js";

export const noExportedZustandStore = {
  id: "no-exported-zustand-store",
  meta: {
    type: "problem",
    docs: {
      description:
        "A zustand store stays inside its store file; only selector hooks leave it.",
    },
    schema: [],
    messages: {
      rawStore:
        "`{{name}}` is exported as the raw zustand store, which lets any module listen to every field and fire any action from wherever it sits. Leave the store unexported here; export selector hooks (useField) and a useActions hook instead.",
    },
  },
  create(context) {
    if (!livesInStoreFolder(context.filename)) return {};
    return {
      ExportNamedDeclaration(exported) {
        for (const declarator of listExportedStores(exported)) {
          context.report({
            node: declarator,
            messageId: "rawStore",
            data: { name: declarator.id.name },
          });
        }
      },
    };
  },
};

function livesInStoreFolder(filename) {
  const path = toPosix(filename);
  return hasFolder(path, "stores") || hasFolder(path, "store");
}

function listExportedStores(exported) {
  const declaration = exported.declaration;
  if (declaration?.type !== "VariableDeclaration") return [];
  return declaration.declarations.filter(
    ({ id, init }) =>
      id.type === "Identifier" &&
      isStoreHookName(id.name) &&
      buildsZustandStore(init),
  );
}

function isStoreHookName(name) {
  const initial = name.charAt(3);
  return (
    name.length >= "useXStore".length &&
    name.startsWith("use") &&
    name.endsWith("Store") &&
    initial >= "A" &&
    initial <= "Z"
  );
}

function buildsZustandStore(initializer) {
  let callee =
    initializer?.type === "CallExpression" ? initializer.callee : null;
  while (callee?.type === "CallExpression") callee = callee.callee;
  const named = callee?.type === "MemberExpression" ? callee.property : callee;
  return named?.type === "Identifier" && named.name === "create";
}
