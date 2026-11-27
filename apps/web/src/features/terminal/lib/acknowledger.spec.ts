import { Terminal } from "@xterm/headless";
import { afterEach, expect, it } from "vitest";

import { Acknowledger } from "~/features/terminal/lib/acknowledger";

type CountingHandle = {
  acknowledged: number[];
  acknowledge(readChars: number): void;
};

type CountingTerminal = {
  pending: (() => void)[];
  written: string[];
  write(data: string, callback?: () => void): void;
  parseOne(): void;
};

const terminals: Terminal[] = [];

afterEach(() => {
  for (const terminal of terminals.splice(0)) {
    terminal.dispose();
  }
});

function countingHandle(): CountingHandle {
  const handle: CountingHandle = {
    acknowledged: [],
    acknowledge(readChars) {
      handle.acknowledged.push(readChars);
    },
  };
  return handle;
}

function headless(): Terminal {
  const terminal = new Terminal({ allowProposedApi: true });
  terminals.push(terminal);
  return terminal;
}

function countingTerminal(): CountingTerminal {
  const terminal: CountingTerminal = {
    pending: [],
    written: [],
    write(data, callback) {
      terminal.written.push(data);
      if (callback) {
        terminal.pending.push(callback);
      }
    },
    parseOne() {
      terminal.pending.shift()?.();
    },
  };
  return terminal;
}

function total(handle: CountingHandle): number {
  return handle.acknowledged.reduce((sum, chars) => sum + chars, 0);
}

function parsed(terminal: Terminal): Promise<void> {
  return new Promise((resolve) => {
    terminal.write("", resolve);
  });
}

it("acknowledges everything the terminal parsed, in UTF-16 characters", async () => {
  const handle = countingHandle();
  const terminal = headless();
  const acknowledger = new Acknowledger(handle);

  acknowledger.write(terminal, "hello ");
  acknowledger.write(terminal, "wörld 🎉\r\n");
  await parsed(terminal);
  await parsed(terminal);

  expect(total(handle)).toBe("hello ".length + "wörld 🎉\r\n".length);
  expect(total(handle)).toBe(16);
});

it("keeps one write callback in flight, whatever the number of chunks", () => {
  const handle = countingHandle();
  const terminal = countingTerminal();
  const acknowledger = new Acknowledger(handle);

  acknowledger.write(terminal, "a");
  acknowledger.write(terminal, "bb");
  acknowledger.write(terminal, "ccc");

  expect(terminal.pending).toHaveLength(1);
  expect(terminal.written).toEqual(["a", "", "bb", "ccc"]);
});

it("acknowledges only what was written before the callback was asked for", () => {
  const handle = countingHandle();
  const terminal = countingTerminal();
  const acknowledger = new Acknowledger(handle);

  acknowledger.write(terminal, "a");
  acknowledger.write(terminal, "bb");
  terminal.parseOne();

  expect(handle.acknowledged).toEqual([1]);
});

it("catches up with what arrived while a callback was in flight", () => {
  const handle = countingHandle();
  const terminal = countingTerminal();
  const acknowledger = new Acknowledger(handle);

  acknowledger.write(terminal, "a");
  acknowledger.write(terminal, "bb");
  acknowledger.write(terminal, "ccc");
  terminal.parseOne();
  terminal.parseOne();

  expect(handle.acknowledged).toEqual([1, 5]);
  expect(terminal.pending).toHaveLength(0);
});

it("asks for a new callback once the last one came back", () => {
  const handle = countingHandle();
  const terminal = countingTerminal();
  const acknowledger = new Acknowledger(handle);

  acknowledger.write(terminal, "a");
  terminal.parseOne();
  acknowledger.write(terminal, "bb");
  terminal.parseOne();

  expect(handle.acknowledged).toEqual([1, 2]);
});

it("ignores a callback asked for before a snapshot", () => {
  const handle = countingHandle();
  const terminal = countingTerminal();
  const acknowledger = new Acknowledger(handle);

  acknowledger.write(terminal, "before");
  acknowledger.restart();
  acknowledger.write(terminal, "after");
  terminal.parseOne();
  terminal.parseOne();

  expect(handle.acknowledged).toEqual(["after".length]);
});
