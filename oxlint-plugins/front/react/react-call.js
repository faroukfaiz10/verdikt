import { lookUpBinding } from "./binding-lookup.js";

const wholeModuleImports = new Set([
  "ImportDefaultSpecifier",
  "ImportNamespaceSpecifier",
]);

export function nameReactCall(context, callee, names) {
  const findReactImport = (identifier) =>
    readReactSpecifier(
      lookUpBinding(context.sourceCode.getScope(identifier), identifier.name),
    );
  if (callee.type === "Identifier") {
    const specifier = findReactImport(callee);
    if (specifier?.type !== "ImportSpecifier") return null;
    const imported = spellImportedName(specifier.imported);
    return names.has(imported) ? imported : null;
  }
  if (
    callee.type !== "MemberExpression" ||
    callee.computed ||
    callee.object.type !== "Identifier" ||
    callee.property.type !== "Identifier" ||
    !names.has(callee.property.name)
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
