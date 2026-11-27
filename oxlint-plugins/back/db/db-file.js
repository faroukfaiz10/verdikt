import { readStaticKey, readStringLiteral } from "../../kit/ast.js";
import { locateInPackageSource } from "../../kit/paths.js";

const specEnding = ".spec.ts";

export const dialects = ["sqlite", "postgres"];
export const migrationFileName = /^(\d{4})-[a-z0-9]+(?:-[a-z0-9]+)*\.ts$/;
export const migrationName = /^(\d{4})-[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const acknowledgementName = "acknowledged";
export const acknowledgementKeys = ["destructive", "rawSql", "locking"];

export function locateInDbSource(filename) {
  return locateInPackageSource(filename, "packages/db");
}

export function isSpecFile(fileName) {
  return fileName.endsWith(specEnding);
}

export function locateMigration(filename) {
  const place = locateInDbSource(filename);
  if (
    place === null ||
    place.folders.length !== 2 ||
    !dialects.includes(place.folders[0]) ||
    place.folders[1] !== "migrations" ||
    !place.fileName.endsWith(".ts") ||
    isSpecFile(place.fileName)
  )
    return null;
  return {
    ...place,
    dialect: place.folders[0],
    name: place.fileName.slice(0, -".ts".length),
  };
}

export function locateMigrationList(filename) {
  const place = locateInDbSource(filename);
  if (
    place === null ||
    place.folders.length !== 1 ||
    !dialects.includes(place.folders[0]) ||
    !place.fileName.endsWith(".migrations.ts")
  )
    return null;
  return { ...place, dialect: place.folders[0] };
}

export function migrationImportPrefix(dialect) {
  return `@repo/db/${dialect}/migrations/`;
}

export function listBindingName(dialect) {
  return `${dialect}Migrations`;
}

export function readPropertyKey(property) {
  if (property.computed) return null;
  if (property.key.type === "Identifier") return property.key.name;
  if (property.key.type === "Literal") return String(property.key.value);
  return null;
}

export function calledMethod(node) {
  if (node.type !== "CallExpression") return null;
  const { callee } = node;
  if (callee.type !== "MemberExpression") return null;
  return readStaticKey(callee);
}

export function receiverCalls(node) {
  const calls = [];
  let current = node.callee?.object;
  while (current !== undefined && current !== null) {
    if (current.type === "CallExpression") {
      calls.push(current);
      current =
        current.callee.type === "MemberExpression"
          ? current.callee.object
          : null;
    } else if (current.type === "MemberExpression") {
      current = current.object;
    } else if (
      current.type === "TSNonNullExpression" ||
      current.type === "ParenthesizedExpression"
    ) {
      current = current.expression;
    } else {
      current = null;
    }
  }
  return calls;
}

export function chainCall(node, method) {
  return receiverCalls(node).find((call) => calledMethod(call) === method);
}

export function isOnAlterTable(node) {
  return receiverCalls(node).some(
    (call) => calledMethod(call) === "alterTable",
  );
}

export function readAcknowledgement(program) {
  for (const statement of program.body) {
    if (
      statement.type !== "ExportNamedDeclaration" ||
      statement.declaration?.type !== "VariableDeclaration"
    )
      continue;
    for (const declarator of statement.declaration.declarations) {
      if (
        declarator.id.type !== "Identifier" ||
        declarator.id.name !== acknowledgementName
      )
        continue;
      return { declarator, reasons: readReasons(declarator.init) };
    }
  }
  return noAcknowledgement();
}

export function noAcknowledgement() {
  return { declarator: null, reasons: new Map() };
}

export function hasReason(acknowledgement, key) {
  const reason = acknowledgement.reasons.get(key);
  return typeof reason === "string" && reason.trim() !== "";
}

export function acknowledgementHint(key) {
  return `add \`export const ${acknowledgementName} = { ${key}: "why this is safe" }\` to the migration`;
}

export function reportStaleReason(context, acknowledgement, key, used) {
  if (used || !acknowledgement.reasons.has(key)) return;
  context.report({
    node: acknowledgement.declarator,
    message: `\`${acknowledgementName}.${key}\` acknowledges something this migration does not do, so it would silently cover the next change made here. Remove the \`${key}\` reason.`,
  });
}

function readReasons(init) {
  const reasons = new Map();
  let object = init;
  while (
    object?.type === "TSAsExpression" ||
    object?.type === "TSSatisfiesExpression"
  )
    object = object.expression;
  if (object?.type !== "ObjectExpression") return reasons;
  for (const property of object.properties) {
    if (property.type !== "Property") continue;
    const key = readPropertyKey(property);
    if (key !== null) reasons.set(key, readStringLiteral(property.value));
  }
  return reasons;
}

export function kyselyBindings(program) {
  const bindings = { named: new Map(), namespaces: new Set() };
  for (const statement of program.body) {
    if (
      statement.type !== "ImportDeclaration" ||
      statement.source.value !== "kysely"
    )
      continue;
    for (const specifier of statement.specifiers) {
      if (specifier.type === "ImportNamespaceSpecifier") {
        bindings.namespaces.add(specifier.local.name);
      } else if (specifier.type === "ImportSpecifier") {
        const imported =
          specifier.imported.type === "Identifier"
            ? specifier.imported.name
            : specifier.imported.value;
        bindings.named.set(specifier.local.name, imported);
      }
    }
  }
  return bindings;
}

const functionTypes = new Set([
  "ArrowFunctionExpression",
  "FunctionExpression",
]);

export function columnCalls(callback) {
  if (!functionTypes.has(callback?.type)) return null;
  const results =
    callback.body.type === "BlockStatement"
      ? callback.body.body
          .filter((statement) => statement.type === "ReturnStatement")
          .map((statement) => statement.argument)
      : [callback.body];
  const calls = [];
  for (const result of results) {
    if (result?.type !== "CallExpression") continue;
    calls.push(...receiverCalls(result).toReversed(), result);
  }
  return calls.map((call) => ({ method: calledMethod(call), call }));
}

export function addedColumnCallback(node) {
  if (calledMethod(node) !== "addColumn" || !isOnAlterTable(node)) return null;
  return { callback: node.arguments[2] ?? null };
}
