import {
  ESCAPE_TAIL_MAX_CHARS,
  escapeTail,
} from "@repo/core/libs/process/escape-tail";
import { Terminal } from "@xterm/headless";
import { describe, expect, it } from "vitest";

function written(terminal: Terminal, text: string): Promise<void> {
  return new Promise((resolve) => {
    terminal.write(text, resolve);
  });
}

describe("escapeTail", () => {
  it("gives back a colour sequence cut before its final byte", () => {
    expect(escapeTail("\u001B[0m     \u001B[38;5;3")).toBe("\u001B[38;5;3");
  });

  it("gives nothing for plain text, or text whose sequences all ended", () => {
    expect(escapeTail("hello\r\n")).toBe("");
    expect(escapeTail("\u001B[38;5;34m✓\u001B[0m done")).toBe("");
    expect(escapeTail("")).toBe("");
  });

  it("gives back a lone escape, and an escape with only its intermediates", () => {
    expect(escapeTail("text\u001B")).toBe("\u001B");
    expect(escapeTail("text\u001B(")).toBe("\u001B(");
    expect(escapeTail("text\u001B(B")).toBe("");
    expect(escapeTail("text\u001B7")).toBe("");
  });

  it("gives back a title or a link that has not reached its terminator", () => {
    expect(escapeTail("a\u001B]0;my ti")).toBe("\u001B]0;my ti");
    expect(escapeTail("a\u001B]0;title\u0007b")).toBe("");
    expect(escapeTail("a\u001B]8;;https://x\u001B\\link")).toBe("");
    expect(escapeTail("a\u001B]0;title\u001B")).toBe("\u001B]0;title\u001B");
  });

  it("gives back a device control string that has not reached its terminator", () => {
    expect(escapeTail("dcs \u001BP1$r")).toBe("\u001BP1$r");
    expect(escapeTail("dcs \u001BP1$r0m\u001B\\")).toBe("");
    expect(escapeTail("apc \u001B_payload")).toBe("\u001B_payload");
  });

  it("knows the single-character introducers a program can send as UTF-8", () => {
    expect(escapeTail("a\u009B38;5")).toBe("\u009B38;5");
    expect(escapeTail("a\u009B38;5m")).toBe("");
    expect(escapeTail("a\u009D0;t")).toBe("\u009D0;t");
    expect(escapeTail("a\u009D0;t\u009C")).toBe("");
  });

  it("keeps a sequence cut across several outputs whole", () => {
    let tail = escapeTail("x\u001B");
    tail = escapeTail(`${tail}[38;`);
    tail = escapeTail(`${tail}2;156`);

    expect(tail).toBe("\u001B[38;2;156");
    expect(escapeTail(`${tail};220;254m`)).toBe("");
  });

  it("keeps only the introducer of a string too long to repeat", () => {
    const payload = "q".repeat(ESCAPE_TAIL_MAX_CHARS);

    expect(escapeTail(`\u001BP${payload}`)).toBe("\u001BP");
    expect(escapeTail(`\u001B]${payload}`)).toBe("\u001B]");
  });

  it("keeps the escape that starts the terminator of a string too long to repeat, so the next output ends it", async () => {
    const clipboard = `\u001B]52;c;${"QUJD".repeat(ESCAPE_TAIL_MAX_CHARS)}\u001B`;
    const tail = escapeTail(`before${clipboard}`);
    const terminal = new Terminal({
      cols: 40,
      rows: 4,
      allowProposedApi: true,
    });

    await written(terminal, `${tail}\\shown`);

    expect(tail).toBe("\u001B]\u001B");
    expect(escapeTail(`${tail}\\shown`)).toBe("");
    expect(terminal.buffer.active.getLine(0)?.translateToString(true)).toBe(
      "shown",
    );
    terminal.dispose();
  });
});
