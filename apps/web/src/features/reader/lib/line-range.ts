export type LineRange = { from: number; to: number };

export type CoveredBlocks = { first: number; last: number };

const RANGE = /^([1-9]\d*)(?:-([1-9]\d*))?$/;

export function lineRangeOf(text: string): LineRange | null {
  const match = RANGE.exec(text);
  if (match === null) return null;
  const from = Number(match[1]);
  return { from, to: Math.max(from, Number(match[2] ?? from)) };
}

export function lineRangeText(range: LineRange): string {
  return range.to > range.from ? `${range.from}-${range.to}` : `${range.from}`;
}

export function lineRangeLabel(range: LineRange): string {
  return range.to > range.from
    ? `Lines ${range.from}–${range.to}`
    : `Line ${range.from}`;
}

export function holdsLine(range: LineRange | null, line: number): boolean {
  return range !== null && line >= range.from && line <= range.to;
}

export function coveredBlocks(
  blocks: readonly { lines: readonly [number, number] }[],
  range: LineRange,
): CoveredBlocks | null {
  const indexes = blocks.flatMap(({ lines: [start, end] }, index) =>
    start + 1 <= range.to && end >= range.from ? [index] : [],
  );
  const first = indexes.at(0);
  const last = indexes.at(-1);
  return first === undefined || last === undefined ? null : { first, last };
}
