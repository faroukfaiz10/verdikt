import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { appDir, releasesDir } from "./lib/bench-app.js";
import { measureForCommit } from "./lib/bench-gate.js";
import { readResults } from "./lib/bench-results.js";
import { readGitState } from "./lib/git-state.js";
import { readJsonFile, stringField } from "./lib/json-fields.js";

const { commit } = readGitState(appDir);
const measure = measureForCommit(readResults(), commit);
if (measure === null) {
  throw new Error(`no conclusive measure of ${commit}`);
}
const version = stringField(
  readJsonFile(join(appDir, "package.json")),
  "version",
);
mkdirSync(releasesDir, { recursive: true });
const file = join(releasesDir, `${version}.json`);
writeFileSync(file, `${JSON.stringify(measure, null, 2)}\n`);
console.log(`measure of this version: ${file}. Commit it after this build.`);
