export type OpenInAppKind = "editor" | "finder" | "terminal";

export interface OpenInAppItem {
  id: string;
  kind: OpenInAppKind;
  name: string;
  hidden: boolean;
}

export interface CustomCommandItem {
  id: string;
  kind: "command";
  name: string;
  command: string;
}

export type OpenInItem = OpenInAppItem | CustomCommandItem;

export interface OpenInApp {
  id: string;
  name: string;
  kind: OpenInAppKind;
  bundleId: string;
}

export type OpenInEntry =
  | { kind: "app"; id: string; hidden: boolean }
  | { kind: "command"; id: string; name: string; command: string };

export type LaunchTarget = OpenInApp | CustomCommandItem;

export interface LaunchPlan {
  itemId: string;
  program: "open" | "shell";
  args: string[];
  cwd: string;
  env: Record<string, string>;
}

export type LaunchOutcome =
  | { state: "running" }
  | { state: "exited"; code: number | null }
  | { state: "missing" };
