import type { DocumentKind } from "@repo/sdk";

import type { FileIconKind } from "~/components/ui/document-thumbnail";

const MARKDOWN = /\.(?:md|markdown)$/i;

const HTML = /\.html?$/i;

const DOCUMENT_KINDS: readonly (readonly [RegExp, DocumentKind])[] = [
  [/\.md$/i, "markdown"],
  [/\.html$/i, "html"],
];

export function fileName(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}

export function folderOf(path: string): string {
  return path.slice(0, path.lastIndexOf("/") + 1);
}

export function iconKindOf(path: string): FileIconKind {
  if (MARKDOWN.test(path)) return "markdown";
  if (HTML.test(path)) return "html";
  return "text";
}

export function documentKindOf(path: string): DocumentKind | null {
  return (
    DOCUMENT_KINDS.find(([extension]) => extension.test(path))?.[1] ?? null
  );
}
