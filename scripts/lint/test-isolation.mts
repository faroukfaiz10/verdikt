import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

import { objectField, parseJsonObject, stringField } from "../lib/json.mts";

const NAME = "test-isolation";
const CONFIG = /(?:^|\/)(?:vitest|playwright|vite)\.config\.ts$/;
const NODE_TEST_SCRIPTS = ["test:scripts", "test:plugins"];
const NODE_IMPORT = "--import ./scripts/test-env/setup.mts";

export function configProblem(file: string, source: string): string | null {
  if (file.endsWith("vite.config.ts") && !/\btest:\s*\{/.test(source)) {
    return null;
  }
  if (file.endsWith("playwright.config.ts")) {
    return source.includes("test-env/isolated-env.mts") &&
      source.includes("allowedTestVariables(")
      ? null
      : "a Playwright config runs allowedTestVariables from scripts/test-env/isolated-env.mts";
  }
  return /\.\.\.isolatedVitest\(/.test(source) && !/\bpool:/.test(source)
    ? null
    : "a Vitest config spreads isolatedVitest() from scripts/test-env/vitest-options.mts and sets no pool of its own";
}

export function scriptProblem(name: string, command: string): string | null {
  return command.includes(NODE_IMPORT)
    ? null
    : `the script ${name} runs node --test with ${NODE_IMPORT}`;
}

function run(): void {
  const files = execFileSync(
    "git",
    ["ls-files", "--cached", "--others", "--exclude-standard"],
    { encoding: "utf8" },
  )
    .split("\n")
    .filter((file) => CONFIG.test(file));
  const offences = files.flatMap((file) => {
    const problem = configProblem(file, readFileSync(file, "utf8"));
    return problem === null ? [] : [`${file}: ${problem}`];
  });
  const scripts = objectField(
    parseJsonObject(readFileSync("package.json", "utf8"), "package.json"),
    "scripts",
  );
  for (const name of NODE_TEST_SCRIPTS) {
    const problem = scriptProblem(name, stringField(scripts, name) ?? "");
    if (problem !== null) offences.push(`package.json: ${problem}`);
  }
  console.log(`${NAME}: ${files.length} test config(s) checked`);
  for (const offence of offences) console.error(offence);
  if (offences.length > 0) {
    console.error(
      `\n${NAME}: ${offences.length} test run(s) would use the real home, git repo and credentials.`,
    );
    process.exitCode = 1;
  }
}

if (process.argv[1] === new URL(import.meta.url).pathname) run();
