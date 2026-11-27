import { lookUpBinding } from "./binding-lookup.js";

export const noManualMemoization = {
  id: "no-manual-memoization",
  meta: {
    type: "problem",
    docs: {
      description:
        "Leave memoization to the React Compiler instead of useMemo, useCallback or memo.",
    },
    schema: [],
    messages: {
      byHand:
        "`{{hook}}` memoizes by hand work the compiler already caches, and its dependency array ends up out of step with the code it wraps. Inline the computation or the function. If the compiler skips this code because of a library it flags as `incompatible-library`, switch this rule off for that single line and leave a comment giving the reason.",
    },
  },
  create(context) {
    const findReactImport = (identifier) =>
      readReactSpecifier(
        lookUpBinding(context.sourceCode.getScope(identifier), identifier.name),
      );
    return {
      CallExpression(call) {
        const hook = nameReactMemoizer(call.callee, findReactImport);
        if (hook !== null) {
          context.report({ node: call, messageId: "byHand", data: { hook } });
        }
      },
    };
  },
};

const reactMemoizers = new Set(["useMemo", "useCallback", "memo"]);
const wholeModuleImports = new Set([
  "ImportDefaultSpecifier",
  "ImportNamespaceSpecifier",
]);

function nameReactMemoizer(callee, findReactImport) {
  if (callee.type === "Identifier") {
    const specifier = findReactImport(callee);
    if (specifier?.type !== "ImportSpecifier") return null;
    const imported = spellImportedName(specifier.imported);
    return reactMemoizers.has(imported) ? imported : null;
  }
  if (
    callee.type !== "MemberExpression" ||
    callee.computed ||
    callee.object.type !== "Identifier" ||
    callee.property.type !== "Identifier" ||
    !reactMemoizers.has(callee.property.name)
  ) {
    return null;
  }
  const holder = findReactImport(callee.object);
  return wholeModuleImports.has(holder?.type) ? callee.property.name : null;
}

function spellImportedName(imported) {
  return imported.type === "Literal" ? String(imported.value) : imported.name;
}

function readReactSpecifier(variable) {
  const imported = variable?.defs?.find(
    (definition) => definition.type === "ImportBinding",
  );
  if (imported?.parent?.type !== "ImportDeclaration") return null;
  return imported.parent.source.value === "react" ? imported.node : null;
}
