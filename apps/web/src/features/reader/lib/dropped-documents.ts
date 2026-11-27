import { documentKindOf } from "~/features/reader/lib/file-path";
import type { PathOfFile } from "~/lib/dropped-file";

export type DroppedDocuments = {
  paths: string[];
  outside: string[];
  refused: boolean;
};

type DropPlace = { pathOfFile: PathOfFile; worktreePath: string | null };

export function droppedDocumentsOf(
  files: readonly File[],
  { pathOfFile, worktreePath }: DropPlace,
): DroppedDocuments {
  const kept = files.filter((file) => documentKindOf(file.name) !== null);
  const paths: string[] = [];
  const outside: string[] = [];
  const prefix = worktreePath === null ? null : `${worktreePath}/`;
  for (const file of kept) {
    const absolute = pathOfFile(file);
    if (prefix === null || absolute?.startsWith(prefix) !== true) {
      outside.push(file.name);
    } else {
      paths.push(absolute.slice(prefix.length));
    }
  }
  return { paths, outside, refused: files.length > 0 && kept.length === 0 };
}
