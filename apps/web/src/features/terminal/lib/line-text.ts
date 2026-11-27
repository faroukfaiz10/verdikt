import type { IBuffer, IBufferLine } from "@xterm/xterm";

type Cell = { x: number; y: number };

type CharsAndCells = { text: string[]; cells: Cell[] };

export type LineText = { text: string; cellOf(index: number): Cell };

const MOST_ON_EACH_SIDE = 2048;

function rowsOf(buffer: IBuffer, row: number): { first: number; last: number } {
  let first = row - 1;
  for (
    let above = 0;
    above < MOST_ON_EACH_SIDE && buffer.getLine(first)?.isWrapped === true;
    above += buffer.getLine(first - 1)?.length ?? 0
  ) {
    first -= 1;
  }
  let last = row - 1;
  for (
    let below = 0;
    below < MOST_ON_EACH_SIDE && buffer.getLine(last + 1)?.isWrapped === true;
    below += buffer.getLine(last)?.length ?? 0
  ) {
    last += 1;
  }
  return { first, last };
}

function readRow(
  { line, y }: { line: IBufferLine; y: number },
  into: CharsAndCells,
) {
  for (let x = 0; x < line.length; x += 1) {
    const cell = line.getCell(x);
    if (cell === undefined || cell.getWidth() === 0) {
      continue;
    }
    const chars = cell.getChars() || " ";
    into.text.push(chars);
    for (let unit = 0; unit < chars.length; unit += 1) {
      into.cells.push({ x: x + 1, y });
    }
  }
}

export function lineTextAt(buffer: IBuffer, row: number): LineText {
  const { first, last } = rowsOf(buffer, row);
  const read: CharsAndCells = { text: [], cells: [] };
  for (let index = first; index <= last; index += 1) {
    const line = buffer.getLine(index);
    if (line !== undefined) {
      readRow({ line, y: index + 1 }, read);
    }
  }
  const fallback = { x: 1, y: row };
  return {
    text: read.text.join(""),
    cellOf: (index) => read.cells[index] ?? read.cells.at(-1) ?? fallback,
  };
}
