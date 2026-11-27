import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

import { readJsonFile } from "./lib/json-fields.js";
import {
  BUILD_INFO_FILE,
  buildInfoOf,
  isZippedFile,
  mapsProblems,
  mapsZipName,
} from "./lib/source-maps.js";

const appDir = fileURLToPath(new URL("..", import.meta.url));
const distDir = join(appDir, "dist");
const releaseDir = join(appDir, "release");

const files = readdirSync(distDir, { recursive: true, encoding: "utf8" })
  .map((file) => relative(distDir, join(distDir, file)).split(sep).join("/"))
  .filter(isZippedFile);

const problems = mapsProblems(files, (file) =>
  readFileSync(join(distDir, file), "utf8"),
);
if (problems.length > 0) {
  throw new Error(`no maps zip for this build:\n${problems.join("\n")}`);
}

const info = buildInfoOf(readJsonFile(join(distDir, BUILD_INFO_FILE)));
mkdirSync(releaseDir, { recursive: true });
const zip = join(releaseDir, mapsZipName(info));
execFileSync("rm", ["-f", zip]);
execFileSync("zip", ["-q", "-X", zip, "-@"], {
  cwd: distDir,
  input: files.join("\n"),
});
console.log(`maps of this build: ${zip}`);
