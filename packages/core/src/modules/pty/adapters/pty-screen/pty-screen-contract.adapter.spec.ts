import { FakePtyScreenAdapter } from "@repo/core/modules/pty/adapters/pty-screen/fake-pty-screen.adapter";
import {
  PTY_SCREEN_PART_LINES,
  PTY_SCREEN_SCROLLBACK_LINES,
  type PtyScreen,
  type PtyScreenPort,
} from "@repo/core/modules/pty/adapters/pty-screen/pty-screen.port";
import { XtermPtyScreenAdapter } from "@repo/core/modules/pty/adapters/pty-screen/xterm-pty-screen.adapter";
import { afterEach, describe, expect, it } from "vitest";

const SIZE = { cols: 80, rows: 24 };
const LINES = 6000;

function parsed(screen: PtyScreen, text: string): Promise<void> {
  return new Promise((resolve) => {
    screen.write(text, resolve);
  });
}

function parts(screen: PtyScreen): string[] {
  const taken: string[] = [];
  const iterator = screen.snapshot();
  for (let step = iterator.next(); step.done !== true; step = iterator.next()) {
    taken.push(step.value);
  }
  return taken;
}

function numbered(line: number): string {
  return `line ${String(line).padStart(6, "0")}`;
}

describe.each([
  ["FakePtyScreenAdapter", (): PtyScreenPort => new FakePtyScreenAdapter()],
  ["XtermPtyScreenAdapter", (): PtyScreenPort => new XtermPtyScreenAdapter()],
])("%s keeps the pty screen port's contract", (_name, create) => {
  const opened: PtyScreen[] = [];

  function open(): PtyScreen {
    const screen = create().open(SIZE);
    opened.push(screen);
    return screen;
  }

  afterEach(() => {
    for (const screen of opened.splice(0)) {
      screen.dispose();
    }
  });

  it("gives back in its snapshot what was written to it", async () => {
    const screen = open();

    await parsed(screen, "hello\r\nworld");

    expect(parts(screen).join("")).toContain("world");
  });

  it("calls back once everything written before is in the snapshot", async () => {
    const screen = open();
    screen.write("first\r\n", () => {});

    await parsed(screen, "");

    expect(parts(screen).join("")).toContain("first");
  });

  it(`keeps the last ${String(PTY_SCREEN_SCROLLBACK_LINES)} lines of a longer output, in parts`, async () => {
    const screen = open();
    const text = Array.from(
      { length: LINES },
      (_, index) => `${numbered(index + 1)}\r\n`,
    ).join("");

    await parsed(screen, text);
    const snapshot = parts(screen);

    expect(snapshot.length).toBeGreaterThan(1);
    expect(snapshot.length).toBeLessThanOrEqual(
      Math.ceil(
        (PTY_SCREEN_SCROLLBACK_LINES + SIZE.rows) / PTY_SCREEN_PART_LINES,
      ),
    );
    const joined = snapshot.join("");
    expect(joined).toContain(numbered(LINES));
    expect(joined).toContain(numbered(LINES - PTY_SCREEN_SCROLLBACK_LINES + 1));
    expect(joined).not.toContain(
      numbered(LINES - PTY_SCREEN_SCROLLBACK_LINES - SIZE.rows),
    );
  });

  it("gives back as its last screen the visible rows, without the history above them", async () => {
    const screen = open();
    const text = Array.from(
      { length: SIZE.rows + 6 },
      (_, index) => `${numbered(index + 1)}\r\n`,
    ).join("");

    await parsed(screen, text);
    const last = screen.last();

    expect(last).toContain(numbered(SIZE.rows + 6));
    expect(last).toContain(numbered(8));
    expect(last).not.toContain(numbered(6));
  });

  it("writes nothing more once disposed", async () => {
    const screen = open();
    await parsed(screen, "kept\r\n");

    screen.dispose();
    screen.write("dropped", () => {});

    expect(parts(screen).join("")).not.toContain("dropped");
  });
});
