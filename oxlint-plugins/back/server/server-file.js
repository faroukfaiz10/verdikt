import { readName, readStaticKey } from "../../kit/ast.js";
import { locateInPackageSource } from "../../kit/paths.js";

const specEnding = /\.(spec|e2e-spec|integration-spec)\.ts$/;

export const routeDecorators = new Set([
  "Get",
  "Post",
  "Put",
  "Patch",
  "Delete",
  "Head",
  "Options",
  "All",
  "Sse",
]);

export function locateInServerSource(filename) {
  return locateInPackageSource(filename, "apps/server");
}

export function isSpecFile(fileName) {
  return specEnding.test(fileName);
}

export function isEdgeController(place) {
  return (
    place.fileName.endsWith(".controller.ts") &&
    place.folders.some(
      (folder) => folder === "commands" || folder === "queries",
    )
  );
}

export function noImports() {
  return { locals: new Map(), namespaces: new Set() };
}

export function collectNamedImports(program, source) {
  const { locals, namespaces } = noImports();
  for (const statement of program.body) {
    if (
      statement.type !== "ImportDeclaration" ||
      statement.source.value !== source
    )
      continue;
    for (const specifier of statement.specifiers) {
      if (specifier.type === "ImportSpecifier")
        locals.set(specifier.local.name, readName(specifier.imported));
      else if (specifier.type === "ImportNamespaceSpecifier")
        namespaces.add(specifier.local.name);
    }
  }
  return { locals, namespaces };
}

export function readImportedName(node, bindings) {
  if (node?.type === "Identifier")
    return bindings.locals.get(node.name) ?? null;
  if (
    node?.type === "MemberExpression" &&
    node.object.type === "Identifier" &&
    bindings.namespaces.has(node.object.name)
  )
    return readStaticKey(node);
  return null;
}

export function readDecoratorCall(decorator, bindings) {
  const { expression } = decorator;
  if (expression.type === "CallExpression") {
    const name = readImportedName(expression.callee, bindings);
    return name === null ? null : { name, args: expression.arguments };
  }
  const name = readImportedName(expression, bindings);
  return name === null ? null : { name, args: null };
}

export function listClasses(program) {
  const classes = [];
  for (const statement of program.body) {
    const declaration =
      statement.type === "ExportNamedDeclaration" ||
      statement.type === "ExportDefaultDeclaration"
        ? statement.declaration
        : statement;
    if (declaration?.type === "ClassDeclaration") classes.push(declaration);
  }
  return classes;
}
