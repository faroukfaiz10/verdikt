export const SCRIPT_DISK_PORT = Symbol("SCRIPT_DISK_PORT");

export const SCRIPT_MAX_BYTES = 256 * 1024;

export type ScriptUnreadableReason =
  | "not-a-file"
  | "too-big"
  | "not-utf8"
  | "unreadable";

export type ScriptFile =
  | { kind: "found"; content: string }
  | { kind: "absent" }
  | { kind: "unreadable"; reason: ScriptUnreadableReason };

export interface ScriptFileInput {
  worktree: string;
  path: string;
}

export interface ScriptDiskPort {
  read(input: ScriptFileInput): Promise<ScriptFile>;
  shown(path: string): string;
}
