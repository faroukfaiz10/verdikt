import {
  type Ink,
  inkAt,
  inkIdOf,
  marksAChange,
} from "~/features/reader/lib/highlight/inks";

export type LineToken = { start: number; end: number; ink: Ink };

type LineRecords = {
  readonly format: "packed24" | "wide32";
  readonly data: Uint32Array;
};

type TokenizedLines = {
  readonly lineCount: number;
  getLineRecords: (line: number) => LineRecords;
};

type EncodeInput = {
  lines: TokenizedLines;
  names: readonly string[];
  language: string;
};

const PACKED_END = 0xff_ff_ff;
const PACKED_ID_SHIFT = 24;

function forEachRecord(
  records: LineRecords,
  visit: (end: number, id: number) => void,
): void {
  const { data } = records;
  if (records.format === "packed24") {
    for (const word of data) visit(word & PACKED_END, word >>> PACKED_ID_SHIFT);
    return;
  }
  for (let index = 0; index + 1 < data.length; index += 2) {
    visit(data[index] ?? 0, data[index + 1] ?? 0);
  }
}

function lineRuns(
  records: LineRecords,
  { names, language }: Omit<EncodeInput, "lines">,
): number[] {
  const runs: number[] = [];
  forEachRecord(records, (end, id) => {
    const ink = inkIdOf(names[id] ?? "", language);
    const signOnly = runs.length === 2 && runs[1] === 0;
    if (
      runs.length > 0 &&
      (runs.at(-1) === ink || (signOnly && marksAChange(ink)))
    ) {
      runs[runs.length - 2] = end;
      runs[runs.length - 1] = ink;
    } else {
      runs.push(end, ink);
    }
  });
  return runs;
}

export function encodeTokens({ lines, ...naming }: EncodeInput): Uint32Array {
  const count = lines.lineCount;
  const starts: number[] = [count];
  const body: number[] = [];
  for (let line = 0; line < count; line += 1) {
    starts.push(count + 2 + body.length);
    for (const value of lineRuns(lines.getLineRecords(line), naming)) {
      body.push(value);
    }
  }
  starts.push(count + 2 + body.length);
  const tokens = new Uint32Array(starts.length + body.length);
  tokens.set(starts);
  tokens.set(body, starts.length);
  return tokens;
}

export function lineTokens(
  tokens: Uint32Array,
  line: number,
): readonly LineToken[] {
  const count = tokens[0] ?? 0;
  if (line < 0 || line >= count) return [];
  const from = tokens[line + 1] ?? 0;
  const to = tokens[line + 2] ?? from;
  const runs: LineToken[] = [];
  let start = 0;
  for (let index = from; index + 1 < to; index += 2) {
    const end = tokens[index] ?? start;
    const ink = inkAt(tokens[index + 1] ?? 0);
    if (ink !== null) runs.push({ start, end, ink });
    start = end;
  }
  return runs;
}
