export type FindTally = {
  rows: Uint32Array;
  counts: Uint32Array;
  total: number;
};

export type FindPlace = { row: number; occurrence: number };

export function tallyOf(rows: Uint32Array, counts: Uint32Array): FindTally {
  let total = 0;
  for (const count of counts) total += count;
  return { rows, counts, total };
}

export function locate(tally: FindTally, ordinal: number): FindPlace {
  let left = ordinal;
  for (const [index, row] of tally.rows.entries()) {
    const count = tally.counts[index] ?? 0;
    if (left < count) return { row, occurrence: left };
    left -= count;
  }
  return { row: tally.rows.at(-1) ?? 0, occurrence: 0 };
}

export function firstFrom(tally: FindTally, row: number): number {
  let before = 0;
  for (const [index, held] of tally.rows.entries()) {
    if (held >= row) return before;
    before += tally.counts[index] ?? 0;
  }
  return 0;
}

export function countAt(tally: FindTally, row: number): number {
  let low = 0;
  let high = tally.rows.length - 1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    const held = tally.rows[middle] ?? 0;
    if (held === row) return tally.counts[middle] ?? 0;
    if (held < row) low = middle + 1;
    else high = middle - 1;
  }
  return 0;
}
