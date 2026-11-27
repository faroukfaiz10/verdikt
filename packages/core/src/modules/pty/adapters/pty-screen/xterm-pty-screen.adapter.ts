import {
  PTY_SCREEN_PART_LINES,
  PTY_SCREEN_SCROLLBACK_LINES,
  type PtyScreen,
  type PtyScreenPort,
} from "@repo/core/modules/pty/adapters/pty-screen/pty-screen.port";
import type { PtySize } from "@repo/core/modules/pty/adapters/pty/pty.port";
import serializeAddon from "@xterm/addon-serialize";
import unicode11Addon from "@xterm/addon-unicode11";
import xtermHeadless from "@xterm/headless";

const { SerializeAddon } = serializeAddon;
const { Unicode11Addon } = unicode11Addon;
const { Terminal } = xtermHeadless;

type Terminal = InstanceType<typeof Terminal>;

const DEFAULT_BACKGROUND = 0;

function freshScreenBelow(rows: number): string {
  const up = rows > 1 ? `\u001B[${String(rows - 1)}A` : "";
  return `\u001B[0m${"\r\n".repeat(rows)}${up}`;
}

class XtermPtyScreen implements PtyScreen {
  private readonly terminal: Terminal;
  private readonly serializer: InstanceType<typeof SerializeAddon> =
    new SerializeAddon();
  private disposed = false;

  public constructor(size: PtySize) {
    this.terminal = new Terminal({
      cols: size.cols,
      rows: size.rows,
      scrollback: PTY_SCREEN_SCROLLBACK_LINES,
      allowProposedApi: true,
    });
    this.terminal.loadAddon(this.serializer);
    this.terminal.loadAddon(new Unicode11Addon());
    this.terminal.unicode.activeVersion = "11";
  }

  public write(text: string, parsed: () => void): void {
    if (!this.disposed) {
      this.terminal.write(text, parsed);
    }
  }

  public resize(size: PtySize): void {
    if (!this.disposed) {
      this.terminal.resize(size.cols, size.rows);
    }
  }

  public *snapshot(): Iterator<string, void> {
    if (this.isDisposed()) {
      return;
    }
    const { rows } = this.terminal;
    const length = this.terminal.buffer.normal.length;
    const lastStart = length - rows - 1;
    const size = Math.max(PTY_SCREEN_PART_LINES, rows + 1);
    let start = 0;
    let from = start + size;
    while (from <= lastStart) {
      const to = Math.min(lastStart, from + PTY_SCREEN_PART_LINES - 1);
      const cut = this.firstCut(from, to);
      if (cut === null) {
        from = to + 1;
        yield "";
      } else {
        const part = this.serializer.serialize({
          range: { start, end: cut - 1 },
          excludeAltBuffer: true,
          excludeModes: true,
        });
        yield start === 0 ? part : `${freshScreenBelow(rows)}${part}`;
        start = cut;
        from = start + size;
      }
      if (this.isDisposed()) {
        return;
      }
    }
    const rest = this.serializer.serialize({
      scrollback: length - start - rows,
    });
    yield start === 0 ? rest : `${freshScreenBelow(rows)}${rest}`;
  }

  public last(): string {
    if (this.isDisposed()) {
      return "";
    }
    return this.serializer.serialize({ scrollback: 0, excludeModes: true });
  }

  public dispose(): void {
    if (!this.disposed) {
      this.disposed = true;
      this.terminal.dispose();
    }
  }

  private isDisposed(): boolean {
    return this.disposed;
  }

  private firstCut(from: number, to: number): number | null {
    for (let line = from; line <= to; line += 1) {
      if (this.canStartAPart(line)) {
        return line;
      }
    }
    return null;
  }

  private canStartAPart(line: number): boolean {
    const buffer = this.terminal.buffer.normal;
    if (buffer.getLine(line)?.isWrapped !== false) {
      return false;
    }
    const lastOfFirstScreen = buffer
      .getLine(line + this.terminal.rows - 1)
      ?.getCell(this.terminal.cols - 1);
    return lastOfFirstScreen?.getBgColorMode() === DEFAULT_BACKGROUND;
  }
}

export class XtermPtyScreenAdapter implements PtyScreenPort {
  public open(size: PtySize): PtyScreen {
    return new XtermPtyScreen(size);
  }
}
