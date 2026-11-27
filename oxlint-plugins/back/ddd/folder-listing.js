import { readdirSync } from "node:fs";

import { fileStem, hasFolder, segments, toPosix } from "../../kit/paths.js";

const anchorTests = new Map([
  ["own", () => true],
  [
    "types",
    (filename, radical, kind) =>
      readFileNamesIn(folderOf(filename)).includes(`${radical}.${kind}.ts`),
  ],
]);

export function folderOf(path) {
  const posix = toPosix(path);
  const cut = posix.lastIndexOf("/");
  if (cut === -1) return ".";
  return cut === 0 ? "/" : path.slice(0, cut);
}

export function readFileNamesIn(folder) {
  try {
    return readdirSync(folder);
  } catch {
    return [];
  }
}

export function folderHoldsFileEnding(folder, ending) {
  return readFileNamesIn(folder).some((name) => name.endsWith(ending));
}

export function anchorBlockFile(filename, kind) {
  const stem = fileStem(filename);
  const dot = stem.lastIndexOf(".");
  const trailer = stem.slice(dot + 1);
  const role = new Map([
    [kind, "own"],
    ["types", "types"],
  ]).get(trailer);
  const radical = stem.slice(0, dot);
  const accepted =
    dot !== -1 &&
    role !== undefined &&
    `${stem}.ts` === segments(filename).at(-1) &&
    hasFolder(filename, "modules") &&
    anchorTests.get(role)?.(filename, radical, kind);
  return accepted ? { radical, role } : null;
}
