import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { basename, dirname, join, resolve } from "node:path";

import { isJsonObject } from "../lib/json.mts";

export type WorktreeSlot = {
  root: string;
  mainCheckout: string;
  slug: string;
  isMainCheckout: boolean;
  composeProject: string;
  composeFiles: string[];
  webPort: number;
  serverPort: number;
  e2ePort: number;
  userDataDir: string | null;
};

type SavedPorts = { webPort: number; serverPort: number; e2ePort: number };

const repoRoot = resolve(import.meta.dirname, "../..");
const slotFile = join(repoRoot, ".worktree.local.json");

function git(args: string[], cwd = repoRoot): string {
  return execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
}

export function slugOf(folder: string): string {
  return basename(folder)
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((piece) => piece !== "")
    .join("-");
}

export function listWorktrees(): string[] {
  return git(["worktree", "list", "--porcelain"])
    .split("\n")
    .filter((line) => line.startsWith("worktree "))
    .map((line) => line.slice("worktree ".length));
}

export async function resolveWorktreeSlot(): Promise<WorktreeSlot> {
  const gitDir = resolve(repoRoot, git(["rev-parse", "--git-dir"]));
  const commonDir = resolve(repoRoot, git(["rev-parse", "--git-common-dir"]));
  if (gitDir === commonDir) {
    return {
      root: repoRoot,
      mainCheckout: repoRoot,
      slug: "main",
      isMainCheckout: true,
      composeProject: "verdikt",
      composeFiles: ["docker-compose.yml", "config/docker/compose.dev.yml"],
      webPort: 5173,
      serverPort: 3000,
      e2ePort: 4173,
      userDataDir: null,
    };
  }
  const slug = slugOf(repoRoot);
  refuseSharedSlug(slug);
  const { webPort, serverPort, e2ePort } = await loadOrPickPorts();
  return {
    root: repoRoot,
    mainCheckout: dirname(commonDir),
    slug,
    isMainCheckout: false,
    composeProject: `verdikt-${slug}`,
    composeFiles: ["docker-compose.yml", "config/docker/compose.worktree.yml"],
    webPort,
    serverPort,
    e2ePort,
    userDataDir: join(repoRoot, "tmp", "desktop-user-data"),
  };
}

export function composeArgs(slot: WorktreeSlot, args: string[]): string[] {
  return [
    "compose",
    "-p",
    slot.composeProject,
    ...slot.composeFiles.flatMap((file) => ["-f", join(slot.root, file)]),
    ...args,
  ];
}

export function forgetPorts(): void {
  if (existsSync(slotFile)) writeFileSync(slotFile, "{}\n");
}

function refuseSharedSlug(slug: string): void {
  const twin = listWorktrees().find(
    (other) =>
      other !== repoRoot && existsSync(other) && slugOf(other) === slug,
  );
  if (twin === undefined) return;
  console.error(
    `worktree: ${twin} already runs as "${slug}"; two worktrees on one name would share a database. Rename this folder.`,
  );
  process.exit(1);
}

async function loadOrPickPorts(): Promise<SavedPorts> {
  const saved = readSavedPorts();
  if (saved !== null) return saved;
  const picked = {
    webPort: await pickFreePort(),
    serverPort: await pickFreePort(),
    e2ePort: await pickFreePort(),
  };
  writeFileSync(slotFile, `${JSON.stringify(picked, null, 2)}\n`);
  return picked;
}

function readSavedPorts(): SavedPorts | null {
  if (!existsSync(slotFile)) return null;
  const parsed: unknown = JSON.parse(readFileSync(slotFile, "utf8"));
  if (!isJsonObject(parsed)) return null;
  const { webPort, serverPort, e2ePort } = parsed;
  return typeof webPort === "number" &&
    typeof serverPort === "number" &&
    typeof e2ePort === "number"
    ? { webPort, serverPort, e2ePort }
    : null;
}

function pickFreePort(): Promise<number> {
  return new Promise((done, fail) => {
    const probe = createServer();
    probe.once("error", fail);
    probe.listen(0, "127.0.0.1", () => {
      const address = probe.address();
      const port =
        typeof address === "object" && address !== null ? address.port : 0;
      probe.close(() => done(port));
    });
  });
}

export function worktreeEnv(slot: WorktreeSlot): Record<string, string> {
  if (slot.isMainCheckout) return {};
  const env: Record<string, string> = {
    VERDIKT_WEB_PORT: String(slot.webPort),
    VERDIKT_WEB_URL: `http://localhost:${slot.webPort}`,
    E2E_PORT: String(slot.e2ePort),
  };
  if (slot.userDataDir !== null) env.VERDIKT_USER_DATA_DIR = slot.userDataDir;
  return env;
}
