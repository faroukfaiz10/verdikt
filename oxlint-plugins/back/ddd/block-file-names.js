import { hasFolder, segments } from "../../kit/paths.js";

export const blockKinds = ["entity", "aggregate", "vo"];

const classSuffixByKind = {
  entity: "Entity",
  aggregate: "Aggregate",
  vo: "VO",
};
const baseClassByKind = {
  entity: "Entity",
  aggregate: "Entity",
  vo: "ValueObject",
};
const wordSeparators = new Set(["-", "_", "."]);

export function classSuffixFor(kind) {
  return classSuffixByKind[kind];
}

export function baseClassFor(kind) {
  return baseClassByKind[kind];
}

export function locateModuleFile(filename) {
  const parts = segments(filename);
  const insideModules = hasFolder(filename, "modules");
  return {
    fileName: parts.at(-1) ?? "",
    folderName: parts.at(-2) ?? "",
    grandparentName: parts.at(-3) ?? "",
    insideModules,
    insideDomain: insideModules && hasFolder(filename, "domain"),
  };
}

export function parseBlockFileName(fileName) {
  if (fileName.endsWith(".stub.ts") || fileName.endsWith(".spec.ts"))
    return null;
  const kind = blockKinds.find(
    (candidate) => stripEnding(fileName, `.${candidate}.ts`) !== null,
  );
  return kind === undefined
    ? null
    : { kind, radical: stripEnding(fileName, `.${kind}.ts`) };
}

function stripEnding(text, ending) {
  return text.length > ending.length && text.endsWith(ending)
    ? text.slice(0, -ending.length)
    : null;
}

export function toPascalCase(radical) {
  let pascal = "";
  let startsWord = true;
  for (const character of radical) {
    if (wordSeparators.has(character)) {
      startsWord = true;
      continue;
    }
    pascal += startsWord ? character.toUpperCase() : character;
    startsWord = false;
  }
  return pascal;
}

export function radicalOfImport(source, ending) {
  return source.split("/").at(-1).slice(0, -ending.length);
}

export function parseStubFileName(fileName) {
  const stem = fileName.slice(0, -".stub.ts".length);
  for (const kind of blockKinds) {
    const radical = stripEnding(stem, `.${kind}`);
    if (radical !== null) return { radical, declaredKind: kind };
  }
  return { radical: stem, declaredKind: null };
}
