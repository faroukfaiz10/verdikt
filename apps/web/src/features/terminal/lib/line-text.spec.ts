import { Unicode11Addon } from "@xterm/addon-unicode11";
import { Terminal } from "@xterm/xterm";
import { afterEach, expect, it } from "vitest";

import { lineTextAt } from "~/features/terminal/lib/line-text";

const terminals: Terminal[] = [];

afterEach(() => {
  for (const term of terminals.splice(0)) term.dispose();
});

async function written(
  data: string,
  size: { cols: number; rows: number } = { cols: 20, rows: 10 },
): Promise<Terminal> {
  const term = new Terminal({ ...size, allowProposedApi: true });
  terminals.push(term);
  term.loadAddon(new Unicode11Addon());
  term.unicode.activeVersion = "11";
  await new Promise<void>((resolve) => {
    term.write(data, resolve);
  });
  return term;
}

it("reads one row as its text, each character in its own cell", async () => {
  const term = await written("see https://a.b\r\n");

  const line = lineTextAt(term.buffer.active, 1);

  expect(line.text.trimEnd()).toBe("see https://a.b");
  expect(line.cellOf(4)).toEqual({ x: 5, y: 1 });
});

it("joins the rows a long line wraps over, from any of them", async () => {
  const term = await written("> https://example.com/a/long/path\r\nnext\r\n");

  const fromFirst = lineTextAt(term.buffer.active, 1);
  const fromSecond = lineTextAt(term.buffer.active, 2);

  expect(fromFirst.text.trimEnd()).toBe("> https://example.com/a/long/path");
  expect(fromSecond.text).toBe(fromFirst.text);
  expect(fromSecond.cellOf(2)).toEqual({ x: 3, y: 1 });
  expect(fromSecond.cellOf(20)).toEqual({ x: 1, y: 2 });
  expect(lineTextAt(term.buffer.active, 3).text.trimEnd()).toBe("next");
});

it("counts a wide character once, on the first of its two cells", async () => {
  const term = await written("界a\r\n");

  const line = lineTextAt(term.buffer.active, 1);

  expect(line.text.startsWith("界a")).toBe(true);
  expect(line.cellOf(1)).toEqual({ x: 3, y: 1 });
});

it("keeps both UTF-16 units of an emoji on its cell", async () => {
  const term = await written("😀b\r\n");

  const line = lineTextAt(term.buffer.active, 1);

  expect(line.text.startsWith("😀b")).toBe(true);
  expect(line.cellOf(0)).toEqual({ x: 1, y: 1 });
  expect(line.cellOf(1)).toEqual({ x: 1, y: 1 });
  expect(line.cellOf(2)).toEqual({ x: 3, y: 1 });
});

it("stops on each side at the first whole row that brings it to 2048 characters", async () => {
  const term = await written(`${"x".repeat(100 * 50)}\r\n`, {
    cols: 100,
    rows: 60,
  });

  const line = lineTextAt(term.buffer.active, 25);

  expect(line.text).toHaveLength((21 + 1 + 21) * 100);
  expect(line.cellOf(0)).toEqual({ x: 1, y: 4 });
  expect(line.cellOf(line.text.length - 1)).toEqual({ x: 100, y: 46 });
});

it("reads nothing past the end of the buffer", async () => {
  const term = await written("");

  const line = lineTextAt(term.buffer.active, 99);

  expect(line.text).toBe("");
  expect(line.cellOf(0)).toEqual({ x: 1, y: 99 });
});

it("answers the last cell for an index past the text", async () => {
  const term = await written("ab\r\n", { cols: 4, rows: 2 });

  expect(lineTextAt(term.buffer.active, 1).cellOf(9)).toEqual({ x: 4, y: 1 });
});
