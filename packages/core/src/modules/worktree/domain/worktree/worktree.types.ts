export const TASKS_FOLDER = ".verdikt/tasks";

export interface RemovalFacts {
  real: string | null;
  worktreesFolder: string | null;
  repoRoot: string | null;
  folder: boolean | null;
  sameDevice: boolean | null;
}

export type NotRemovable =
  | "outside-worktrees"
  | "repo-root"
  | "other-device"
  | "not-a-folder";
