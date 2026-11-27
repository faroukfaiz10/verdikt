import {
  chmodSync,
  closeSync,
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
  writeSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LOG_FILE_MAX_BYTES, LogFile, logFilePath } from "./log-file.js";

vi.mock("node:fs", async (original) => {
  const actual = await original<typeof import("node:fs")>();
  return {
    ...actual,
    writeSync: vi.fn(actual.writeSync),
    closeSync: vi.fn(actual.closeSync),
  };
});

let directory: string;
let failures: unknown[];

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), "verdikt-log-file-"));
  failures = [];
  vi.mocked(closeSync).mockClear();
});

afterEach(() => {
  chmodSync(directory, 0o755);
  rmSync(directory, { recursive: true, force: true });
});

function open(
  options: { directory?: string; maxBytes?: number } = {},
): LogFile {
  return new LogFile({
    directory: options.directory ?? directory,
    name: "main",
    maxBytes: options.maxBytes ?? LOG_FILE_MAX_BYTES,
    onRotationFailed: (error) => failures.push(error),
  });
}

function seed(generation: number, text: string): void {
  writeFileSync(logFilePath({ directory, name: "main", generation }), text);
}

function read(generation: number): string {
  return readFileSync(
    logFilePath({ directory, name: "main", generation }),
    "utf8",
  );
}

describe("LogFile", () => {
  it("appends each line at once, in order, ending it with a newline", () => {
    seed(0, "running\n");
    const file = open();

    file.write('{"msg":"one"}\n');
    file.write('{"msg":"two"}');

    expect(read(0)).toBe('running\n{"msg":"one"}\n{"msg":"two"}\n');
    expect(readdirSync(directory)).toHaveLength(1);
  });

  it("shifts the previous launches' files and starts an empty one when rotated", () => {
    seed(0, "last\n");
    seed(1, "before\n");
    seed(2, "oldest\n");
    const file = open();

    file.rotate();
    file.write("new");

    expect(read(0)).toBe("new\n");
    expect(read(1)).toBe("last\n");
    expect(read(2)).toBe("before\n");
    expect(readdirSync(directory)).toHaveLength(3);
  });

  it("leaves the older files alone when the current one is still empty", () => {
    seed(1, "before\n");
    const file = open();

    file.rotate();

    expect(read(0)).toBe("");
    expect(read(1)).toBe("before\n");
    expect(readdirSync(directory)).toHaveLength(2);
  });

  it("creates the directory it is given", () => {
    const nested = join(directory, "a", "b");

    const file = open({ directory: nested });

    expect(existsSync(file.path)).toBe(true);
  });

  it("rotates past its size limit and keeps three files", () => {
    const file = open({ maxBytes: 10 });

    for (const line of ["first-line", "second-line", "third-line"]) {
      file.write(line);
    }

    expect(read(0)).toBe("");
    expect(read(1)).toBe("third-line\n");
    expect(read(2)).toBe("second-line\n");
    expect(readdirSync(directory)).toHaveLength(3);
  });

  it("keeps appending to the current file and reports once when it cannot rotate", () => {
    const file = open({ maxBytes: 10 });
    chmodSync(directory, 0o555);

    file.write("first-line");
    file.write("second-line");

    expect(read(0)).toBe("first-line\nsecond-line\n");
    expect(failures).toHaveLength(1);
  });

  it("drops lines without throwing when the directory cannot be created", () => {
    const blocker = join(directory, "not-a-directory");
    writeFileSync(blocker, "");

    const file = open({ directory: blocker });

    expect(() => file.write("lost")).not.toThrow();
  });
});

describe("LogFile under failing writes", () => {
  it("rotates as soon as the file reaches its limit exactly", () => {
    const file = open({ maxBytes: "exact\n".length });

    file.write("exact");

    expect(read(1)).toBe("exact\n");
    expect(read(0)).toBe("");
  });

  it("drops a line it cannot write, then goes on", () => {
    const file = open();
    vi.mocked(writeSync).mockImplementationOnce(() => {
      throw new Error("disk full");
    });

    expect(() => file.write("lost")).not.toThrow();
    file.write("kept");

    expect(read(0)).toBe("kept\n");
  });

  it("survives a descriptor it cannot close, and still rotates", () => {
    const file = open();
    file.write("before");
    vi.mocked(closeSync).mockImplementationOnce(() => {
      throw new Error("bad descriptor");
    });

    expect(() => file.rotate()).not.toThrow();
    file.write("after");

    expect(read(1)).toBe("before\n");
    expect(read(0)).toBe("after\n");
  });

  it("closes the previous descriptor when it rotates", () => {
    const file = open();
    file.write("before");

    file.rotate();

    expect(closeSync).toHaveBeenCalledOnce();
  });
});
