import {
  PASTE_UNFINISHED_MAX_CHARS,
  PtyPaste,
} from "@repo/core/modules/pty/services/pty-runner/pty-paste.service";
import { Terminal } from "@xterm/headless";
import { describe, expect, it } from "vitest";

const ON = "\u001B[?2004h";
const OFF = "\u001B[?2004l";
const OPEN = "\u001B[200~";
const CLOSE = "\u001B[201~";

function pasteOver(): { paste: PtyPaste; written: string[] } {
  const written: string[] = [];
  const paste = new PtyPaste({
    write: (text) => {
      written.push(text);
    },
  });
  return { paste, written };
}

function followed(...chunks: string[]): PtyPaste {
  const { paste } = pasteOver();
  for (const chunk of chunks) {
    paste.follow(chunk);
  }
  return paste;
}

function writtenTo(terminal: Terminal, text: string): Promise<void> {
  return new Promise((resolve) => {
    terminal.write(text, resolve);
  });
}

describe("PtyPaste", () => {
  it("refuses a paste before the program ever asked for bracketed paste, and writes nothing", () => {
    const { paste, written } = pasteOver();
    paste.follow("$ ");

    expect(paste.paste("hello")).toBe("not-bracketed");
    expect(written).toEqual([]);
  });

  it("writes the text in one bracketed frame once the program asked for it", () => {
    const { paste, written } = pasteOver();
    paste.follow(`welcome${ON}> `);

    expect(paste.paste("hello\nworld")).toBe("pasted");
    expect(written).toEqual([`${OPEN}hello\nworld${CLOSE}`]);
  });

  it("refuses again once the program turned bracketed paste off", () => {
    const { paste, written } = pasteOver();
    paste.follow(ON);
    paste.follow(`${OFF}$ `);

    expect(paste.paste("hello")).toBe("not-bracketed");
    expect(written).toEqual([]);
  });

  it("accepts again when the program asks once more after a Ctrl+C redraws its prompt", () => {
    const paste = followed(ON, `^C${OFF}\r\n`, `${ON}> `);

    expect(paste.paste("again")).toBe("pasted");
  });

  it("reads the mode among other private modes of one sequence", () => {
    expect(followed("\u001B[?1004;2004h").paste("a")).toBe("pasted");
    expect(followed(ON, "\u001B[?25;2004l").paste("a")).toBe("not-bracketed");
    expect(followed("\u001B[?20041h").paste("a")).toBe("not-bracketed");
    expect(followed("\u001B[2004h").paste("a")).toBe("not-bracketed");
  });

  it("reads the 8-bit control sequence introducer", () => {
    expect(followed("\u009B?2004h").paste("a")).toBe("pasted");
    expect(followed(`${ON}\u009B?2004l`).paste("a")).toBe("not-bracketed");
    expect(followed(ON, "\u009B?2004l").paste("a")).toBe("not-bracketed");
  });

  it("reads a sequence cut between two chunks, even inside its parameters", () => {
    expect(followed("text\u001B", "[?2004h").paste("a")).toBe("pasted");
    expect(followed("\u001B[?20", "04h").paste("a")).toBe("pasted");
    expect(followed("\u001B[?1004;", "2004", "h").paste("a")).toBe("pasted");
    expect(followed("\u009B?2004", "h").paste("a")).toBe("pasted");
  });

  it("forgets an unfinished sequence longer than its limit", () => {
    const long = `\u001B[?${"1;".repeat(PASTE_UNFINISHED_MAX_CHARS)}`;

    expect(followed(long, "2004h").paste("a")).toBe("not-bracketed");
  });

  it("ignores a sequence a cancel aborts, and other escapes", () => {
    expect(followed("\u001B[?2004\u0018h").paste("a")).toBe("not-bracketed");
    expect(followed("\u001B7\u001B\u001B[?2004h").paste("a")).toBe("pasted");
    expect(followed(ON, "\u001B[?2004$p").paste("a")).toBe("pasted");
    expect(followed(ON, "\u001B[0m\u001B[?2004m").paste("a")).toBe("pasted");
  });

  it("turns the mode off on a full reset and on a soft reset", () => {
    expect(followed(ON, "\u001Bc").paste("a")).toBe("not-bracketed");
    expect(followed(ON, "\u001B[!p").paste("a")).toBe("not-bracketed");
    expect(followed(ON, "\u001B", "c").paste("a")).toBe("not-bracketed");
  });

  it("writes line ends as LF, never a CR", () => {
    const { paste, written } = pasteOver();
    paste.follow(ON);

    paste.paste("one\r\ntwo\rthree\n");

    expect(written).toEqual([`${OPEN}one\ntwo\nthree\n${CLOSE}`]);
    expect(written.join("")).not.toContain("\r");
  });

  it("refuses a text holding an escape or an 8-bit introducer, and writes nothing", () => {
    const { paste, written } = pasteOver();
    paste.follow(ON);

    expect(paste.paste(`a${CLOSE}\r`)).toBe("unsafe");
    expect(paste.paste("a\u009B201~")).toBe("unsafe");
    expect(written).toEqual([]);
  });

  it("keeps a text ending on a surrogate pair intact", () => {
    const { paste, written } = pasteOver();
    paste.follow(ON);

    paste.paste("note 😀");

    expect(written).toEqual([`${OPEN}note 😀${CLOSE}`]);
  });

  describe("agrees with a real terminal on the mode", () => {
    it.each([
      { name: "never asked", chunks: ["$ "] },
      { name: "asked", chunks: [ON] },
      { name: "asked, then turned off", chunks: [ON, OFF] },
      { name: "asked again after a Ctrl+C", chunks: [ON, `^C${OFF}`, ON] },
      { name: "asked among other modes", chunks: ["\u001B[?1004;2004h"] },
      { name: "turned off among others", chunks: [ON, "\u001B[?25;2004l"] },
      { name: "a mode that only starts like it", chunks: ["\u001B[?20041h"] },
      { name: "a public mode of the same number", chunks: ["\u001B[2004h"] },
      { name: "an 8-bit introducer", chunks: ["\u009B?2004h"] },
      { name: "cut in its parameters", chunks: ["\u001B[?20", "04h"] },
      { name: "cut after the escape", chunks: ["\u001B", "[?2004h"] },
      { name: "a full reset", chunks: [ON, "\u001Bc"] },
      { name: "a soft reset", chunks: [ON, "\u001B[!p"] },
      { name: "both introducers", chunks: [`${ON}\u009B?2004l`] },
      { name: "other finals", chunks: [ON, "\u001B[0m\u001B[?2004m"] },
      { name: "a sequence a cancel aborts", chunks: ["\u001B[?2004\u0018h"] },
      { name: "another escape first", chunks: ["\u001B7\u001B\u001B[?2004h"] },
    ])("$name", async ({ chunks }) => {
      const terminal = new Terminal({ allowProposedApi: true });
      const paste = followed(...chunks);
      for (const chunk of chunks) {
        await writtenTo(terminal, chunk);
      }

      expect(paste.paste("a") === "pasted").toBe(
        terminal.modes.bracketedPasteMode,
      );
      terminal.dispose();
    });
  });
});
