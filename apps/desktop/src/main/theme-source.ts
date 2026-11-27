import { readFile, rename, writeFile } from "node:fs/promises";

import { type HostTheme, isHostTheme } from "@repo/host/host-protocol";
import type { Logger } from "@repo/logging/logger";
import { nativeTheme } from "electron";

export type ThemeSourceOptions = {
  file: string;
  deadlineMs: number;
  logger: Logger;
};

const FOLLOW_THE_SYSTEM: HostTheme = "system";

function themeIn(text: string): HostTheme | null {
  try {
    const theme: unknown = Reflect.get(Object(JSON.parse(text)), "theme");
    return isHostTheme(theme) ? theme : null;
  } catch {
    return null;
  }
}

function isAbsent(error: unknown): boolean {
  return error instanceof Error && Reflect.get(error, "code") === "ENOENT";
}

export class ThemeSource {
  private current: HostTheme = FOLLOW_THE_SYSTEM;
  private knownOnDisk: HostTheme | null = null;
  private applied = false;
  private writing: Promise<void> = Promise.resolve();

  public constructor(private readonly options: ThemeSourceOptions) {}

  public async restore(): Promise<void> {
    const stored = await this.read();
    if (stored !== null) {
      this.knownOnDisk ??= stored;
    }
    if (!this.applied) {
      this.set(stored ?? FOLLOW_THE_SYSTEM);
    }
  }

  public apply(theme: HostTheme): void {
    this.applied = true;
    if (theme !== this.current) {
      this.set(theme);
    }
    if (theme === this.knownOnDisk) {
      return;
    }
    this.knownOnDisk = theme;
    this.writing = this.writing.then(() => this.write(theme));
  }

  public written(): Promise<void> {
    return this.writing;
  }

  private set(theme: HostTheme): void {
    this.current = theme;
    nativeTheme.themeSource = theme;
  }

  private async read(): Promise<HostTheme | null> {
    const { file, deadlineMs, logger } = this.options;
    const deadline = Promise.withResolvers<null>();
    const timer = setTimeout(() => deadline.resolve(null), deadlineMs);
    timer.unref();
    try {
      const text = await Promise.race([
        readFile(file, "utf8"),
        deadline.promise,
      ]);
      if (text === null) {
        logger.warn(
          "boot config too slow to read, the theme follows the system",
          {
            deadlineMs,
          },
        );
        return null;
      }
      const theme = themeIn(text);
      if (theme === null) {
        logger.warn("boot config unreadable, the theme follows the system");
      }
      return theme;
    } catch (error) {
      if (isAbsent(error)) {
        return FOLLOW_THE_SYSTEM;
      }
      logger.warn("boot config unreadable, the theme follows the system", {
        err: error,
      });
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  private async write(theme: HostTheme): Promise<void> {
    const { file, logger } = this.options;
    const temporary = `${file}.tmp`;
    try {
      await writeFile(temporary, JSON.stringify({ theme }));
      await rename(temporary, file);
    } catch (error) {
      logger.error("boot config could not be written", { err: error });
    }
  }
}
