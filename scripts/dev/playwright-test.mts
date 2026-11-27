import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

import { parseJsonObject, stringField } from "../lib/json.mts";

const NEEDS = "--needs";
const NEEDS_BROWSER = "--needs-browser";
const LIST = "--list";
const PACKAGED_EXECUTABLE = "VERDIKT_E2E_EXECUTABLE";

export type Invocation = {
  needs: string[];
  browsers: string[];
  args: string[];
};

export function parseInvocation(argv: readonly string[]): Invocation {
  const needs: string[] = [];
  const browsers: string[] = [];
  let index = 0;
  for (;;) {
    const flag = argv[index];
    const value = argv[index + 1];
    if (value === undefined) break;
    if (flag === NEEDS) needs.push(value);
    else if (flag === NEEDS_BROWSER) browsers.push(value);
    else break;
    index += 2;
  }
  const rest = argv.slice(index);
  const [first, ...afterDashes] = rest;
  return { needs, browsers, args: first === "--" ? afterDashes : rest };
}

function packageName(appDir: string): string {
  const manifest = join(appDir, "package.json");
  return (
    stringField(
      parseJsonObject(readFileSync(manifest, "utf8"), manifest),
      "name",
    ) ?? appDir
  );
}

export function missingBuild(
  appDir: string,
  { needs, args }: Invocation,
  env: NodeJS.ProcessEnv,
): string | null {
  if (args.includes(LIST) || env[PACKAGED_EXECUTABLE] !== undefined) {
    return null;
  }
  const missing = needs.filter((path) => !existsSync(join(appDir, path)));
  if (missing.length === 0) return null;
  const name = packageName(appDir);
  return `${name}: ${missing.join(", ")} missing, so there is no build to test. Run \`pnpm test:e2e --filter=${name} -- <specs>\` from the root, which builds ${name} first when it changed, or build it before running this script.`;
}

export function missingBrowsers(
  appDir: string,
  { browsers, args }: Invocation,
  executablePath: (browser: string) => string,
): string | null {
  if (args.includes(LIST)) return null;
  const missing = browsers.filter(
    (browser) => !existsSync(executablePath(browser)),
  );
  if (missing.length === 0) return null;
  return `${packageName(appDir)}: Playwright's ${missing.join(", ")} is not installed on this machine. Run \`pnpm --filter ${packageName(appDir)} exec playwright install ${missing.join(" ")}\` once.`;
}

export function browserExecutable(
  playwright: unknown,
  browser: string,
): string {
  if (typeof playwright !== "function" && typeof playwright !== "object")
    return "";
  if (playwright === null) return "";
  const type: unknown = Reflect.get(playwright, browser);
  if (typeof type !== "object" || type === null) return "";
  const read: unknown = Reflect.get(type, "executablePath");
  if (typeof read !== "function") return "";
  const path: unknown = Reflect.apply(read, type, []);
  return typeof path === "string" ? path : "";
}

if (process.argv[1] === import.meta.filename) {
  const invocation = parseInvocation(process.argv.slice(2));
  const require = createRequire(join(process.cwd(), "package.json"));
  const problem =
    missingBuild(process.cwd(), invocation, process.env) ??
    missingBrowsers(process.cwd(), invocation, (browser) => {
      const playwright: unknown = require("@playwright/test");
      return browserExecutable(playwright, browser);
    });
  if (problem !== null) {
    console.error(problem);
    process.exit(1);
  }
  const cli = require.resolve("@playwright/test/cli");
  const child = spawn(process.execPath, [cli, "test", ...invocation.args], {
    stdio: "inherit",
  });
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"] as const) {
    process.on(signal, () => child.kill(signal));
  }
  child.on("error", (error) => {
    console.error(error.message);
    process.exit(1);
  });
  child.on("exit", (code) => process.exit(code ?? 1));
}
