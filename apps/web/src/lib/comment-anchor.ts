import type { CommentAnchor } from "@repo/sdk";

export type Placement = {
  block: number;
  unit: number;
  start: number;
  end: number;
};

export type SourceLine = {
  line: number;
  columns: readonly [start: number, end: number] | null;
};

export type AnchoredThread = { placement: Placement; source: SourceLine };

export type AnchorCapture = { anchor: CommentAnchor; placement: Placement };

export type ColumnBand = { start: number; end: number };

export type ColumnGeometry = {
  tops: ReadonlyMap<string, number>;
  draft: number | null;
  band: ColumnBand;
};

export function sameBand(a: ColumnBand, b: ColumnBand): boolean {
  return a.start === b.start && a.end === b.end;
}

export function sameTops(
  a: ReadonlyMap<string, number>,
  b: ReadonlyMap<string, number>,
): boolean {
  if (a.size !== b.size) return false;
  for (const [id, top] of a) if (b.get(id) !== top) return false;
  return true;
}

export function sameColumnGeometry(
  a: ColumnGeometry | null,
  b: ColumnGeometry,
): boolean {
  return (
    a !== null &&
    a.draft === b.draft &&
    sameBand(a.band, b.band) &&
    sameTops(a.tops, b.tops)
  );
}
