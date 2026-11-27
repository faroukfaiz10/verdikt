import { createHash } from "node:crypto";
import { posix } from "node:path";

import { booleanField, stringField } from "./json-fields.js";

const CODE_FILE = /\.(?:mjs|cjs|js)$/;
const REQUIRED_MAPS = [
  "host/host.mjs.map",
  "host/main.mjs.map",
  "main/main.mjs.map",
  "preload/preload.cjs.map",
];
const WEB_MAP = /^web\/assets\/.+\.js\.map$/;
const MAP_REFERENCE = "sourceMappingURL=";
const COMMIT_SHOWN = 12;

export const BUILD_INFO_FILE = "build-info.json";

const BUILD_ID_LENGTH = 16;

export type BuildInfo = {
  version: string;
  commit: string;
  dirty: boolean;
  buildId: string;
};

export function buildInfoOf(value: unknown): BuildInfo {
  return {
    version: stringField(value, "version"),
    commit: stringField(value, "commit"),
    dirty: booleanField(value, "dirty"),
    buildId: stringField(value, "buildId"),
  };
}

export function buildIdOf(
  files: readonly string[],
  contentOf: (file: string) => Buffer,
): string {
  const hash = createHash("sha256");
  for (const file of files.filter(isBundle).toSorted()) {
    hash.update(`${file}\0`).update(contentOf(file));
  }
  return hash.digest("hex").slice(0, BUILD_ID_LENGTH);
}

function isBundle(file: string): boolean {
  return (
    CODE_FILE.test(file) && !file.split(posix.sep).includes("node_modules")
  );
}

export function isZippedFile(file: string): boolean {
  if (file.split(posix.sep).includes("node_modules")) {
    return false;
  }
  return (
    file === BUILD_INFO_FILE || file.endsWith(".map") || CODE_FILE.test(file)
  );
}

export function mapsProblems(
  files: readonly string[],
  codeOf: (file: string) => string,
): string[] {
  const present = new Set(files);
  const problems = REQUIRED_MAPS.filter((map) => !present.has(map)).map(
    (map) => `missing ${map}: rebuild this bundle`,
  );
  if (!files.some((file) => WEB_MAP.test(file))) {
    problems.push("missing the map of the web bundle: rebuild web");
  }
  for (const file of files) {
    if (file.endsWith(".map") && !present.has(file.slice(0, -".map".length))) {
      problems.push(`${file} has no bundle next to it`);
    }
    if (CODE_FILE.test(file) && codeOf(file).includes(MAP_REFERENCE)) {
      problems.push(`${file} points at its map, and a shipped bundle must not`);
    }
  }
  if (!present.has(BUILD_INFO_FILE)) {
    problems.push(`missing ${BUILD_INFO_FILE}: run the build`);
  }
  return problems;
}

export function mapsZipName({
  version,
  commit,
  dirty,
}: Pick<BuildInfo, "version" | "commit" | "dirty">): string {
  const suffix = dirty ? "-dirty" : "";
  return `verdikt-maps-${version}-${commit.slice(0, COMMIT_SHOWN)}${suffix}.zip`;
}
