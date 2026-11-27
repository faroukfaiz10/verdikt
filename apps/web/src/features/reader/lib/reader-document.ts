import type { LineRange } from "~/features/reader/lib/line-range";

export type ReaderDocument = {
  id: string;
  name: string;
  path: string;
  text: string;
  fingerprint: string;
};

export type ReaderView = "rendered" | "source";

export type ReaderSource =
  | { kind: "task" }
  | { kind: "member"; owner: { name: string } };

export type PathTarget = "tab" | "editor";

export type ResolvedPath = { path: string; target: PathTarget };

export type ResolvedPaths = ReadonlyMap<string, ResolvedPath>;

export type ReaderLinks = {
  resolvePaths: (paths: readonly string[]) => Promise<ResolvedPaths>;
  onOpenPath: (file: ResolvedPath, lines: LineRange | null) => void;
  onOpenLink: (url: string) => void;
  editorName: string;
  rootLabel?: string;
};

export const RENDER_LIMIT = 1_048_576;

export function opensIn(target: PathTarget, editorName: string): string {
  return target === "editor" ? `Opens in ${editorName}` : "Opens in a tab";
}
