import { execFileSync } from "node:child_process";

export type GitState = { commit: string; dirty: boolean };

export function readGitState(cwd: string): GitState {
  const git = (...args: string[]): string =>
    execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
  return {
    commit: git("rev-parse", "HEAD"),
    dirty: git("status", "--porcelain") !== "",
  };
}
