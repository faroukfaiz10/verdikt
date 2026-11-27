export function ownDocumentPath(
  worktreePath: string | null,
  path: string,
): string | null {
  if (worktreePath === null || worktreePath === "") {
    return null;
  }
  return `${worktreePath.replace(/\/+$/u, "")}/${path}`;
}
