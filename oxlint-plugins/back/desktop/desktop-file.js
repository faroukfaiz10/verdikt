import { posix } from "node:path";

import { readName, readStaticKey, readStringLiteral } from "../../kit/ast.js";
import { locateInPackageSource, toPosix } from "../../kit/paths.js";

const specEnding = /\.(spec|test)\.tsx?$/;

export const bridgeModule = "@repo/sdk/electron-bridge";
export const hostProtocolModule = "@repo/host/host-protocol";
export const ptyProcessProtocolModule = "@repo/host/pty-process-protocol";

export function locateInDesktopSource(filename) {
  const place = locateInPackageSource(filename, "apps/desktop");
  if (place === null) return null;
  return {
    ...place,
    side: place.folders.length > 0 ? place.folders[0] : null,
    spec: specEnding.test(place.fileName),
  };
}

export function locateRuntimeFile(filename) {
  const place = locateInDesktopSource(filename);
  return place === null || place.spec ? null : place;
}

export function isMainFile(place, path) {
  return place.side === "main" && place.path === `main/${path}`;
}

export function resolveRelativeImport(filename, source) {
  if (!source.startsWith("./") && !source.startsWith("../")) return null;
  const from = toPosix(filename);
  return locateInDesktopSource(posix.join(posix.dirname(from), source));
}

export function noImports() {
  return { locals: new Map(), namespaces: new Set() };
}

export function collectImports(program, source) {
  const { locals, namespaces } = noImports();
  for (const statement of program.body) {
    if (
      statement.type !== "ImportDeclaration" ||
      statement.source.value !== source ||
      statement.importKind === "type"
    )
      continue;
    for (const specifier of statement.specifiers) {
      if (specifier.type === "ImportSpecifier") {
        if (specifier.importKind === "type") continue;
        locals.set(specifier.local.name, readName(specifier.imported));
      } else namespaces.add(specifier.local.name);
    }
  }
  return { locals, namespaces };
}

export function readImported(node, bindings) {
  const target = unwrap(node);
  if (target?.type === "Identifier")
    return bindings.locals.get(target.name) ?? null;
  if (
    target?.type === "MemberExpression" &&
    target.object.type === "Identifier" &&
    bindings.namespaces.has(target.object.name)
  )
    return readStaticKey(target);
  return null;
}

export function readImportedCall(node, bindings) {
  const { callee } = node;
  if (callee.type !== "MemberExpression") return null;
  const object = readImported(callee.object, bindings);
  const method = readStaticKey(callee);
  if (object === null || method === null) return null;
  return { object, method };
}

export function comesFrom(node, bindings) {
  const target = unwrap(node);
  if (readImported(target, bindings) !== null) return true;
  return (
    target?.type === "MemberExpression" &&
    readImported(target.object, bindings) !== null
  );
}

export function readPropertyKey(property) {
  if (property.computed) return readStringLiteral(property.key);
  if (property.key.type === "Identifier") return property.key.name;
  return readStringLiteral(property.key);
}

export function isStringLike(node) {
  const target = unwrap(node);
  return (
    (target?.type === "Literal" && typeof target.value === "string") ||
    target?.type === "TemplateLiteral"
  );
}

export function unwrap(node) {
  let current = node;
  while (
    current?.type === "TSAsExpression" ||
    current?.type === "TSSatisfiesExpression" ||
    current?.type === "TSNonNullExpression" ||
    current?.type === "TSTypeAssertion" ||
    current?.type === "ParenthesizedExpression" ||
    current?.type === "ChainExpression"
  )
    current = current.expression;
  return current;
}
