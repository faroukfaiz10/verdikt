import { locateInPackageSource, toPosix } from "../../kit/paths.js";

const contractFileName = /^([a-z0-9]+(?:-[a-z0-9]+)*)\.contract\.ts$/;

export const reservedContractKeys = new Set([
  "then",
  "bind",
  "call",
  "apply",
  "valueOf",
  "toString",
  "toJSON",
]);

export function locateInSdkSource(filename) {
  if (typeof filename !== "string" || toPosix(filename) !== filename)
    return null;
  return locateInPackageSource(filename, "packages/sdk");
}

export function readContractName(fileName) {
  return contractFileName.exec(fileName)?.[1] ?? null;
}

export function locateContractFile(filename) {
  const place = locateInSdkSource(filename);
  if (place === null || place.folders.length > 0) return null;
  const moduleName = readContractName(place.fileName);
  if (moduleName === null) return null;
  return {
    ...place,
    moduleName,
    camelName: toCamelCase(moduleName),
  };
}

export function isSdkIndexFile(filename) {
  const place = locateInSdkSource(filename);
  return place?.folders.length === 0 && place.fileName === "index.ts";
}

function toCamelCase(kebabName) {
  return kebabName.replaceAll(/-([a-z0-9])/g, (_match, letter) =>
    letter.toUpperCase(),
  );
}

export function readChain(node) {
  const methods = [];
  const calls = [];
  let current = node;
  for (;;) {
    if (current.type === "CallExpression") {
      calls.push(current);
      current = current.callee;
    } else if (
      current.type === "MemberExpression" &&
      !current.computed &&
      current.property.type === "Identifier"
    ) {
      methods.push(current.property.name);
      current = current.object;
    } else {
      break;
    }
  }
  return {
    root: current.type === "Identifier" ? current.name : null,
    methods: methods.toReversed(),
    calls: calls.toReversed(),
  };
}

export function readPropertyKey(property) {
  if (property.computed) return null;
  if (property.key.type === "Identifier") return property.key.name;
  if (property.key.type === "Literal") return String(property.key.value);
  return null;
}

export function walkContractTree(node, visitors) {
  if (node === null || node === undefined) return;
  if (node.type === "ObjectExpression") {
    visitors.onObject?.(node);
    for (const property of node.properties) {
      if (property.type === "Property")
        walkContractTree(property.value, visitors);
    }
    return;
  }
  const chain = readChain(node);
  if (chain.root !== "oc") return;
  if (chain.methods.includes("router")) {
    for (const call of chain.calls) {
      for (const argument of call.arguments)
        walkContractTree(argument, visitors);
    }
    return;
  }
  visitors.onProcedure?.(node, chain);
}

export function exportedConstInits(program) {
  const inits = [];
  for (const statement of program.body) {
    const declaration =
      statement.type === "ExportNamedDeclaration"
        ? statement.declaration
        : null;
    if (declaration?.type !== "VariableDeclaration") continue;
    for (const declarator of declaration.declarations) {
      if (declarator.id.type === "Identifier" && declarator.init)
        inits.push({ name: declarator.id.name, init: declarator.init });
    }
  }
  return inits;
}
