export const DOCUMENT_PATH_MAX = 1024;

export const SYNC_DOCUMENT_MAX_BYTES = {
  markdown: 5 * 1024 * 1024,
  html: 5 * 1024 * 1024,
} as const;

export type SyncDocumentKind = keyof typeof SYNC_DOCUMENT_MAX_BYTES;

export const SYNC_DOCUMENT_LARGEST_BYTES = Math.max(
  ...Object.values(SYNC_DOCUMENT_MAX_BYTES),
);

export const SYNC_DOCUMENT_EXTENSIONS = {
  markdown: ".md",
  html: ".html",
} as const satisfies Record<SyncDocumentKind, string>;

const KINDS: readonly SyncDocumentKind[] = ["markdown", "html"];

const PERCENT_ENCODED = /%(?:2e|2f|5c|00)/iu;

const DELETE = 0x7f;

const FIRST_PRINTABLE = 0x20;

function hasControlCharacter(path: string): boolean {
  for (let index = 0; index < path.length; index += 1) {
    const code = path.charCodeAt(index);
    if (code < FIRST_PRINTABLE || code === DELETE) {
      return true;
    }
  }
  return false;
}

export function documentKindOf(path: string): SyncDocumentKind | null {
  const lower = path.toLowerCase();
  return (
    KINDS.find((kind) => lower.endsWith(SYNC_DOCUMENT_EXTENSIONS[kind])) ?? null
  );
}

function segmentRefusal(path: string): string | null {
  const segments = path.split("/");
  if (segments.some((segment) => segment === "")) {
    return "empty segment";
  }
  if (segments.some((segment) => segment === "." || segment === "..")) {
    return "dot segment";
  }
  return null;
}

export function documentPathRefusal(path: string): string | null {
  if (path === "") {
    return "empty";
  }
  if (path.length > DOCUMENT_PATH_MAX) {
    return "too long";
  }
  if (path.startsWith("/")) {
    return "absolute";
  }
  if (path.includes("\\")) {
    return "backslash";
  }
  if (hasControlCharacter(path)) {
    return "control character";
  }
  if (PERCENT_ENCODED.test(path)) {
    return "percent-encoded";
  }
  const segment = segmentRefusal(path);
  if (segment !== null) {
    return segment;
  }
  return documentKindOf(path) === null ? "not a document" : null;
}
