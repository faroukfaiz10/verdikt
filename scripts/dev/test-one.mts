import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

const WATCH = "--watch";
const NODE_TEST = /\.spec\.(?:mts|js)$/u;
const SPEC_FILE = /\.spec\.[cm]?[jt]sx?$/u;
const SHOWS_CONSOLE = "--silent=false";
const NODE_SETUP = "scripts/test-env/setup.mts";
const ROOT_VITEST_CONFIG = "scripts/test-env/vitest.config.ts";

export type TestRun = {
  cwd: string;
  command: string;
  args: string[];
};

export type Request = {
  watch: boolean;
  files: string[];
  flags: string[];
};

export function parseRequest(argv: readonly string[]): Request {
  const given = argv.filter((arg) => arg !== "--");
  return {
    watch: given.includes(WATCH),
    files: given.filter((arg) => SPEC_FILE.test(arg)),
    flags: given.filter((arg) => !SPEC_FILE.test(arg) && arg !== WATCH),
  };
}

export function packageOf(
  file: string,
  root: string,
  exists: (path: string) => boolean = existsSync,
): string {
  let dir = dirname(file);
  while (dir.startsWith(root) && dir !== root) {
    if (exists(join(dir, "package.json"))) return dir;
    dir = dirname(dir);
  }
  return root;
}

function runOf(
  dir: string,
  files: string[],
  root: string,
  { watch, flags }: Request,
): TestRun {
  const local = files.map((file) => relative(dir, file));
  if (files.every((file) => NODE_TEST.test(file))) {
    return {
      cwd: root,
      command: process.execPath,
      args: [
        "--import",
        `./${NODE_SETUP}`,
        "--test",
        ...(watch ? [WATCH] : []),
        ...flags,
        ...files.map((file) => relative(root, file)),
      ],
    };
  }
  const rootConfig =
    dir === root ? ["--config", ROOT_VITEST_CONFIG, "--root", "."] : [];
  return {
    cwd: dir,
    command: "pnpm",
    args: [
      "exec",
      "vitest",
      ...(watch ? [] : ["run"]),
      SHOWS_CONSOLE,
      ...rootConfig,
      ...flags,
      ...local,
    ],
  };
}

export function planRuns(
  request: Request,
  cwd: string,
  root: string,
  exists: (path: string) => boolean = existsSync,
): TestRun[] {
  const groups = new Map<string, { dir: string; files: string[] }>();
  for (const file of request.files) {
    const path = resolve(cwd, file);
    const dir = packageOf(path, root, exists);
    const key = `${dir}\n${String(NODE_TEST.test(path))}`;
    const group = groups.get(key) ?? { dir, files: [] };
    group.files.push(path);
    groups.set(key, group);
  }
  return [...groups.values()].map(({ dir, files }) =>
    runOf(dir, files, root, request),
  );
}

export function refusal(request: Request, runs: TestRun[]): string | null {
  if (request.files.length === 0) {
    return "Name the spec files to run: `pnpm test:one <file>...`, from any folder of the repo.";
  }
  if (request.watch && runs.length > 1) {
    return "`pnpm test:watch` watches the specs of one package at a time.";
  }
  return null;
}

if (process.argv[1] === import.meta.filename) {
  const root = resolve(import.meta.dirname, "../..");
  const request = parseRequest(process.argv.slice(2));
  const cwd = process.env.INIT_CWD ?? process.cwd();
  const runs = planRuns(request, cwd, root);
  const problem = refusal(request, runs);
  if (problem !== null) {
    console.error(problem);
    process.exit(1);
  }
  let failed = false;
  for (const run of runs) {
    const { status } = spawnSync(run.command, run.args, {
      cwd: run.cwd,
      stdio: "inherit",
    });
    if (status !== 0) failed = true;
  }
  process.exit(failed ? 1 : 0);
}
