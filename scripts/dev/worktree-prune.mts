import { execFileSync, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";

import { isJsonObject, parseJsonArray, stringField } from "../lib/json.mts";
import { listWorktrees, slugOf } from "./worktree.mts";

const liveProjects = new Set(
  listWorktrees()
    .filter((folder) => existsSync(folder))
    .map((folder) => `verdikt-${slugOf(folder)}`),
);
const projects = parseJsonArray(
  execFileSync("docker", ["compose", "ls", "--all", "--format", "json"], {
    encoding: "utf8",
  }),
  "docker compose ls",
);
const orphans = projects
  .filter(isJsonObject)
  .map((project) => stringField(project, "Name") ?? "")
  .filter((name) => name.startsWith("verdikt-") && !liveProjects.has(name));

if (orphans.length === 0) {
  console.log("worktree:prune: every verdikt-* stack still has its worktree");
}
for (const name of orphans) {
  console.log(`worktree:prune: removing ${name}, whose worktree is gone`);
  spawnSync(
    "docker",
    ["compose", "-p", name, "down", "--volumes", "--remove-orphans"],
    {
      stdio: "inherit",
    },
  );
}
