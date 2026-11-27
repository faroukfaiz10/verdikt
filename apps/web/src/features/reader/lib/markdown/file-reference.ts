import { type LineRange, lineRangeOf } from "~/features/reader/lib/line-range";

export type FileReference = { path: string; lines: LineRange | null };

const REFERENCE = /^((?:[\w.@-]+\/)*[\w.@-]+\.[A-Za-z0-9]+)(?::(.*))?$/;

const SCHEME = /^[a-z][a-z\d+.-]*:/i;

export function fileReference(text: string): FileReference | null {
  const match = REFERENCE.exec(text);
  const path = match?.[1];
  if (match === null || path === undefined) return null;
  const suffix = match[2];
  if (suffix === undefined) return { path, lines: null };
  const lines = lineRangeOf(suffix);
  return lines === null ? null : { path, lines };
}

function joined(folder: string, path: string): string | null {
  const parts: string[] = [];
  for (const part of `${folder}${path}`.split("/")) {
    if (part === "..") {
      if (parts.pop() === undefined) return null;
    } else if (part !== "." && part !== "") {
      parts.push(part);
    }
  }
  return parts.join("/");
}

export function linkedPath(href: string, folder: string): string | null {
  if (SCHEME.test(href) || href.startsWith("/") || href.startsWith("#")) {
    return null;
  }
  let path: string;
  try {
    path = decodeURI(href.replace(/[?#].*$/, ""));
  } catch {
    return null;
  }
  if (path.endsWith("/")) return null;
  const reference = fileReference(joined(folder, path) ?? "");
  return reference?.lines === null ? reference.path : null;
}
