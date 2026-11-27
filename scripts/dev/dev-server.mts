import { execFileSync, spawn, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { superviseChild } from "./supervise.mts";
import { composeArgs, resolveWorktreeSlot } from "./worktree.mts";

const slot = await resolveWorktreeSlot();
const serverDir = join(slot.root, "apps", "server");
const envFile = join(serverDir, ".env");

function run(command: string, args: string[]): void {
  const result = spawnSync(command, args, { stdio: "inherit" });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

function setEnvValues(file: string, values: Record<string, string>): void {
  const pending = new Map(Object.entries(values));
  const lines = readFileSync(file, "utf8")
    .split("\n")
    .map((line) => {
      const key = line.slice(0, line.indexOf("="));
      const value = pending.get(key);
      if (value === undefined) return line;
      pending.delete(key);
      return `${key}=${value}`;
    });
  while (lines.at(-1) === "") lines.pop();
  for (const [key, value] of pending) lines.push(`${key}=${value}`);
  writeFileSync(file, `${lines.join("\n")}\n`);
}

if (!existsSync(envFile)) {
  const mainEnv = join(slot.mainCheckout, "apps", "server", ".env");
  const source =
    !slot.isMainCheckout && existsSync(mainEnv)
      ? mainEnv
      : join(serverDir, ".env.example");
  copyFileSync(source, envFile);
  console.log(`wrote ${envFile} from ${source}`);
}

if (!/^VERDIKT_BLOB_DIR=/mu.test(readFileSync(envFile, "utf8"))) {
  setEnvValues(envFile, { VERDIKT_BLOB_DIR: join(serverDir, ".blobs") });
}

run("docker", composeArgs(slot, ["up", "--detach", "--wait", "postgres"]));

if (!slot.isMainCheckout) {
  const published = execFileSync(
    "docker",
    composeArgs(slot, ["port", "postgres", "5432"]),
    { encoding: "utf8" },
  ).trim();
  const postgresPort = published.slice(published.lastIndexOf(":") + 1);
  const password = process.env.POSTGRES_PASSWORD ?? "verdikt";
  setEnvValues(envFile, {
    PORT: String(slot.serverPort),
    DATABASE_URL: `postgres://verdikt:${password}@localhost:${postgresPort}/verdikt`,
    VERDIKT_PUBLIC_URL: `http://localhost:${slot.serverPort}`,
  });
  console.log(
    `worktree "${slot.slug}": server on http://localhost:${slot.serverPort}, postgres on localhost:${postgresPort} (compose project ${slot.composeProject})`,
  );
}

const child = spawn(
  "pnpm",
  ["exec", "turbo", "run", "dev", "--filter=server"],
  {
    stdio: "inherit",
  },
);
superviseChild(child);
