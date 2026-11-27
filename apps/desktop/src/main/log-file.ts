import {
  closeSync,
  fstatSync,
  mkdirSync,
  openSync,
  renameSync,
  rmSync,
  writeSync,
} from "node:fs";
import { join } from "node:path";

import type { LogSink } from "@repo/logging/logger";

export const LOG_FILE_MAX_BYTES = 10 * 1024 * 1024;
const LOG_FILES_KEPT = 3;

export type LogFileOptions = {
  directory: string;
  name: string;
  maxBytes: number;
  onRotationFailed: (error: unknown) => void;
};

export function logFilePath({
  directory,
  name,
  generation,
}: {
  directory: string;
  name: string;
  generation: number;
}): string {
  return join(
    directory,
    generation === 0 ? `${name}.log` : `${name}.${generation}.log`,
  );
}

export class LogFile implements LogSink {
  public readonly path: string;
  private fd: number | null = null;
  private size = 0;
  private rotationFailed = false;

  public constructor(private readonly options: LogFileOptions) {
    this.path = logFilePath({
      directory: options.directory,
      name: options.name,
      generation: 0,
    });
    this.open();
  }

  public write(line: string): void {
    if (this.fd === null) {
      return;
    }
    try {
      this.size += writeSync(this.fd, line.endsWith("\n") ? line : `${line}\n`);
    } catch {
      return;
    }
    if (this.size >= this.options.maxBytes && !this.rotationFailed) {
      this.rotate();
    }
  }

  public rotate(): void {
    if (this.fd !== null && this.size === 0) {
      return;
    }
    this.close();
    try {
      shiftGenerations(this.options.directory, this.options.name);
    } catch (error) {
      this.rotationFailed = true;
      this.open();
      this.options.onRotationFailed(error);
      return;
    }
    this.open();
  }

  private open(): void {
    try {
      mkdirSync(this.options.directory, { recursive: true });
      this.fd = openSync(this.path, "a");
      this.size = fstatSync(this.fd).size;
    } catch {
      this.fd = null;
    }
  }

  private close(): void {
    if (this.fd === null) {
      return;
    }
    const fd = this.fd;
    this.fd = null;
    try {
      closeSync(fd);
    } catch {
      return;
    }
  }
}

function shiftGenerations(directory: string, name: string): void {
  rmSync(logFilePath({ directory, name, generation: LOG_FILES_KEPT - 1 }), {
    force: true,
  });
  for (let generation = LOG_FILES_KEPT - 2; generation >= 0; generation -= 1) {
    try {
      renameSync(
        logFilePath({ directory, name, generation }),
        logFilePath({ directory, name, generation: generation + 1 }),
      );
    } catch (error) {
      if (!isMissing(error)) {
        throw error;
      }
    }
  }
}

function isMissing(error: unknown): boolean {
  return error instanceof Error && "code" in error && error.code === "ENOENT";
}
