import { readStaticKey, readStringLiteral } from "../../kit/ast.js";
import { locateInPackageSource } from "../../kit/paths.js";

const specEnding = ".spec.ts";

export function locateInHostSource(filename) {
  return locateInPackageSource(filename, "packages/host");
}

export function isSpecFile(fileName) {
  return fileName.endsWith(specEnding);
}

export function isHostFile(filename, path) {
  return locateInHostSource(filename)?.path === path;
}

export function isRouterFile(filename) {
  const place = locateInHostSource(filename);
  return (
    place?.folders.length === 1 &&
    place.folders[0] === "rpc" &&
    place.fileName.endsWith(".router.ts") &&
    !isSpecFile(place.fileName)
  );
}

export function isMapperFile(filename) {
  const place = locateInHostSource(filename);
  return (
    place?.folders.length === 2 &&
    place.folders[0] === "rpc" &&
    place.folders[1] === "mappers" &&
    place.fileName.endsWith(".mapper.ts") &&
    !isSpecFile(place.fileName)
  );
}

export function isProcess(node) {
  return node?.type === "Identifier" && node.name === "process";
}

const listenerMethods = new Set([
  "on",
  "once",
  "addListener",
  "prependListener",
  "prependOnceListener",
]);

export function readProcessListener(node) {
  const { callee } = node;
  if (callee.type !== "MemberExpression" || !isProcess(callee.object))
    return null;
  const method = readStaticKey(callee);
  if (method === null || !listenerMethods.has(method)) return null;
  return readStringLiteral(node.arguments[0]);
}
