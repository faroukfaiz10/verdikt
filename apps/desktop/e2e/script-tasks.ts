import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  type ElectronApplication,
  type Locator,
  type Page,
} from "@playwright/test";

import { createGitRepo, git } from "./git-repo.js";

const COMMIT = [
  "-c",
  "user.name=Verdikt Test",
  "-c",
  "user.email=test@verdikt.invalid",
  "-c",
  "commit.gpgsign=false",
  "commit",
  "--quiet",
];

export type ScriptRepo = { root: string; remove: () => void };

function writeScript(
  root: string,
  name: "launch.sh" | "teardown.sh",
  { script, executable }: { script: string; executable: boolean },
): string {
  const path = join(root, ".verdikt", name);
  mkdirSync(join(root, ".verdikt"), { recursive: true });
  writeFileSync(path, script);
  chmodSync(path, executable ? 0o755 : 0o644);
  return path;
}

export function writeLaunch(
  root: string,
  script: string,
  { executable = true }: { executable?: boolean } = {},
): string {
  return writeScript(root, "launch.sh", { script, executable });
}

export function writeTeardown(root: string, script: string): string {
  return writeScript(root, "teardown.sh", { script, executable: true });
}

export function commitAll(root: string, message: string): void {
  git(root, "add", "--all");
  git(root, ...COMMIT, "-m", message);
}

export function repoWithLaunch(
  script: string,
  options: { executable?: boolean } = {},
): ScriptRepo {
  const top = realpathSync(mkdtempSync(join(tmpdir(), "verdikt-e2e-")));
  const root = createGitRepo(join(top, "platform"));
  writeLaunch(root, script, options);
  commitAll(root, "add launch.sh");
  return {
    root,
    remove: () => {
      rmSync(top, { recursive: true, force: true });
    },
  };
}

export function repoWithScripts({
  launch,
  teardown,
}: {
  launch: string;
  teardown: string;
}): ScriptRepo {
  const made = repoWithLaunch(launch);
  writeTeardown(made.root, teardown);
  commitAll(made.root, "add teardown.sh");
  return made;
}

export function repoWithoutLaunch(): ScriptRepo {
  const top = realpathSync(mkdtempSync(join(tmpdir(), "verdikt-e2e-")));
  const root = createGitRepo(join(top, "platform"));
  return {
    root,
    remove: () => {
      rmSync(top, { recursive: true, force: true });
    },
  };
}

export async function homeOf(app: ElectronApplication): Promise<string> {
  return app.evaluate(({ app: electron }) => electron.getPath("home"));
}

export function trustDialog(page: Page): Locator {
  return page.getByRole("dialog");
}

export function taskShell(page: Page): Locator {
  return page.getByRole("main", { name: "Task shell" });
}

export function launchLog(page: Page): Locator {
  return page.getByRole("log", { name: "launch log" });
}

export function teardownLog(page: Page): Locator {
  return page.getByRole("log", { name: "teardown log" });
}

export async function portIn(log: Locator): Promise<number> {
  const text = (await log.textContent()) ?? "";
  return Number(/VERDIKT_PORT=(\d+)/u.exec(text)?.[1] ?? Number.NaN);
}
