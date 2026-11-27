import type { UncommittedFile } from "@repo/core/modules/git/adapters/git/git.port";

export type StatusFile = Pick<UncommittedFile, "path" | "status">;

export type LineCounts = Pick<UncommittedFile, "added" | "removed">;

const FIELDS_BEFORE_PATH: Record<string, number> = { "1": 8, u: 10 };
const COUNT = /^\d+$/u;

function recordsOf(printed: string): string[] | null {
  if (printed === "") {
    return [];
  }
  return printed.endsWith("\0") ? printed.slice(0, -1).split("\0") : null;
}

function statusOf(xy: string): UncommittedFile["status"] {
  if (xy.includes("D")) {
    return "deleted";
  }
  return xy.startsWith("A") ? "added" : "modified";
}

function changedOf(record: string, fields: number): StatusFile | null {
  const parts = record.split(" ");
  const path = parts.slice(fields).join(" ");
  const xy = parts[1];
  if (parts.length <= fields || path === "" || xy?.length !== 2) {
    return null;
  }
  return { path, status: statusOf(xy) };
}

function fileOf(record: string): StatusFile | null {
  if (record.startsWith("? ")) {
    const path = record.slice(2);
    return path === "" ? null : { path, status: "untracked" };
  }
  const fields = FIELDS_BEFORE_PATH[record.slice(0, record.indexOf(" "))];
  return fields === undefined ? null : changedOf(record, fields);
}

export function filesOf(printed: string): StatusFile[] | null {
  const records = recordsOf(printed);
  if (records === null) {
    return null;
  }
  const files = records.map(fileOf);
  const read = files.filter((file) => file !== null);
  return read.length === files.length ? read : null;
}

export interface CountedFile {
  file: StatusFile;
  stats: Map<string, LineCounts> | null;
  lines: number | null;
}

export function countedOf({
  file,
  stats,
  lines,
}: CountedFile): UncommittedFile {
  if (file.status === "untracked") {
    return { ...file, added: lines, removed: lines === null ? null : 0 };
  }
  const counts = stats?.get(file.path);
  return {
    ...file,
    added: counts?.added ?? null,
    removed: counts?.removed ?? null,
  };
}

function readable(printed: string | undefined): printed is string {
  return printed === "-" || (printed !== undefined && COUNT.test(printed));
}

function countOf(printed: string): number | null {
  return printed === "-" ? null : Number(printed);
}

export function statsOf(printed: string): Map<string, LineCounts> | null {
  const records = recordsOf(printed);
  if (records === null) {
    return null;
  }
  const stats = new Map<string, LineCounts>();
  for (const record of records) {
    const [first, second, ...rest] = record.split("\t");
    const path = rest.join("\t");
    if (!readable(first) || !readable(second) || path === "") {
      return null;
    }
    stats.set(path, { added: countOf(first), removed: countOf(second) });
  }
  return stats;
}
