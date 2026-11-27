import type { DiffSide } from "~/features/reader/lib/engine/engine-protocol";
import type { LineRange } from "~/features/reader/lib/line-range";
import type { DiffLine } from "~/features/reader/lib/markdown/block";

export type Diff = { lines: DiffLine[]; added: number; removed: number };

type DiffRow = { side: DiffSide; line: number };

export type DiffPrograms = {
  before: string;
  after: string;
  rows: readonly (DiffRow | null)[];
};

const HUNK = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/;

const META = /^(?:(?:---|\+\+\+) \S|\\)/;

export function diffLines(code: string): Diff {
  const diff: Diff = { lines: [], added: 0, removed: 0 };
  let before = 1;
  let after = 1;
  for (const text of code.split("\n")) {
    const hunk = HUNK.exec(text);
    if (hunk !== null) {
      before = Number(hunk[1]);
      after = Number(hunk[2]);
      diff.lines.push({ kind: "hunk", before: null, after: null, text });
    } else if (META.test(text)) {
      diff.lines.push({ kind: "hunk", before: null, after: null, text });
    } else if (text.startsWith("+") || text.startsWith("~")) {
      diff.added += 1;
      diff.lines.push({ kind: "added", before: null, after, text });
      after += 1;
    } else if (text.startsWith("-")) {
      diff.removed += 1;
      diff.lines.push({ kind: "removed", before, after: null, text });
      before += 1;
    } else {
      diff.lines.push({ kind: "context", before, after, text });
      before += 1;
      after += 1;
    }
  }
  return diff;
}

export function openingLine(lines: readonly DiffLine[]): LineRange | null {
  if (!lines.some((line) => HUNK.test(line.text))) return null;
  const first = lines.find(
    (line) => line.kind === "added" || line.kind === "context",
  );
  const after = first?.after ?? null;
  return after === null ? null : { from: after, to: after };
}

export function diffPrograms(lines: readonly DiffLine[]): DiffPrograms {
  const before: string[] = [];
  const after: string[] = [];
  const rows = lines.map((line): DiffRow | null => {
    const code = line.text.slice(1);
    if (line.kind === "hunk") return null;
    if (line.kind === "removed") {
      before.push(code);
      return { side: "before", line: before.length - 1 };
    }
    if (line.kind === "context") before.push(code);
    after.push(code);
    return { side: "after", line: after.length - 1 };
  });
  return { before: before.join("\n"), after: after.join("\n"), rows };
}
