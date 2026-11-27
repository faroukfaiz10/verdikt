import { execFileSync } from "node:child_process";
import {
  mkdtemp,
  open,
  readdir,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { LogFields, Logger } from "@repo/logging/logger";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ThemeSource } from "./theme-source.js";

const nativeTheme = vi.hoisted(() => ({ themeSource: "system" }));

vi.mock("electron", () => ({ nativeTheme }));

type Entry = { level: string; message: string };

function recordingLogger(entries: Entry[]): Logger {
  const record =
    (level: string) =>
    (message: string, _fields?: LogFields): void => {
      entries.push({ level, message });
    };
  const logger: Logger = {
    trace: record("trace"),
    debug: record("debug"),
    info: record("info"),
    warn: record("warn"),
    error: record("error"),
    fatal: record("fatal"),
    child: () => logger,
  };
  return logger;
}

describe("ThemeSource", () => {
  let directory: string;
  let file: string;
  let entries: Entry[];

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), "verdikt-theme-source-"));
    file = join(directory, "boot-config.json");
    entries = [];
    nativeTheme.themeSource = "system";
  });

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true });
  });

  function source(deadlineMs = 1000): ThemeSource {
    return new ThemeSource({
      file,
      deadlineMs,
      logger: recordingLogger(entries),
    });
  }

  it("sets the theme the file holds", async () => {
    await writeFile(file, JSON.stringify({ theme: "dark" }));

    await source().restore();

    expect(nativeTheme.themeSource).toBe("dark");
  });

  it("follows the system when the file is absent, and writes nothing", async () => {
    nativeTheme.themeSource = "light";

    await source().restore();

    expect(nativeTheme.themeSource).toBe("system");
    await expect(readdir(directory)).resolves.toEqual([]);
  });

  it.each([
    ["is not JSON", "dark"],
    ["names no theme", JSON.stringify({ theme: "sepia" })],
    ["holds no theme", JSON.stringify([])],
  ])(
    "follows the system when the file %s, and says so",
    async (_case, text) => {
      await writeFile(file, text);

      await source().restore();

      expect(nativeTheme.themeSource).toBe("system");
      expect(entries).toContainEqual({
        level: "warn",
        message: "boot config unreadable, the theme follows the system",
      });
    },
  );

  it("follows the system when the file takes longer than its deadline to read", async () => {
    execFileSync("mkfifo", [file]);
    try {
      const startedAt = performance.now();

      await source(50).restore();

      expect(performance.now() - startedAt).toBeLessThan(1000);
      expect(nativeTheme.themeSource).toBe("system");
    } finally {
      const writer = await open(file, "w");
      await writer.close();
    }
  });

  it("rewrites a file it could not read even when the host announces System", async () => {
    await writeFile(file, "dark");
    const themes = source();
    await themes.restore();

    themes.apply("system");
    await themes.written();

    await expect(readFile(file, "utf8")).resolves.toBe(
      JSON.stringify({ theme: "system" }),
    );
  });

  it("rewrites a file it read too slowly even when the host announces System", async () => {
    execFileSync("mkfifo", [file]);
    const themes = source(50);
    await themes.restore();
    const writer = await open(file, "w");
    await writer.close();

    themes.apply("system");
    await themes.written();

    await expect(readFile(file, "utf8")).resolves.toBe(
      JSON.stringify({ theme: "system" }),
    );
  });

  it("writes nothing when the file is absent and the host announces System", async () => {
    const themes = source();
    await themes.restore();

    themes.apply("system");
    await themes.written();

    await expect(readdir(directory)).resolves.toEqual([]);
  });

  it("sets a new theme and writes it through a temporary file", async () => {
    const themes = source();
    await themes.restore();

    themes.apply("dark");
    await themes.written();

    expect(nativeTheme.themeSource).toBe("dark");
    await expect(readFile(file, "utf8")).resolves.toBe(
      JSON.stringify({ theme: "dark" }),
    );
    await expect(readdir(directory)).resolves.toEqual(["boot-config.json"]);
  });

  it("writes nothing when the theme it is given is the one it holds", async () => {
    await writeFile(file, JSON.stringify({ theme: "dark" }));
    const themes = source();
    await themes.restore();
    await rm(file);

    themes.apply("dark");
    await themes.written();

    await expect(readdir(directory)).resolves.toEqual([]);
  });

  it("keeps the theme the host announced while the file was still being read", async () => {
    await writeFile(file, JSON.stringify({ theme: "dark" }));
    const themes = source();
    const restoring = themes.restore();

    themes.apply("light");
    await restoring;
    await themes.written();

    expect(nativeTheme.themeSource).toBe("light");
    await expect(readFile(file, "utf8")).resolves.toBe(
      JSON.stringify({ theme: "light" }),
    );
  });

  it("restores the theme it wrote on the next launch", async () => {
    const first = source();
    await first.restore();
    first.apply("light");
    await first.written();
    nativeTheme.themeSource = "system";

    await source().restore();

    expect(nativeTheme.themeSource).toBe("light");
  });
});
