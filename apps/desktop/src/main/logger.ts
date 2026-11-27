import { randomUUID } from "node:crypto";

import {
  createPinoLogger,
  type Logger,
  type LogSink,
} from "@repo/logging/logger";

import { LOG_FILE_MAX_BYTES, LogFile } from "./log-file.js";

export type LoggingOptions = {
  directory: string;
  dev: boolean;
  primary: boolean;
};

export type Logging = {
  readonly run: string;
  readonly main: Logger;
  readonly renderer: Logger;
  openHostLog(): LogSink;
};

export function startLogging({
  directory,
  dev,
  primary,
}: LoggingOptions): Logging {
  const run = randomUUID();
  const terminal = dev ? openTerminal() : null;
  const openFile = (name: string): LogFile =>
    new LogFile({
      directory,
      name,
      maxBytes: LOG_FILE_MAX_BYTES,
      onRotationFailed: (error) => {
        root.warn("log file rotation failed, appending to the current file", {
          file: name,
          err: error,
        });
      },
    });
  const mainFile = openFile("main");
  const root = createPinoLogger({
    level: dev ? "debug" : "info",
    bindings: { run },
    destination: tee(mainFile, terminal),
  });
  if (primary) {
    mainFile.rotate();
  }
  return {
    run,
    main: root.child({ service: "main" }),
    renderer: root.child({ service: "renderer" }),
    openHostLog() {
      const hostFile = openFile("host");
      hostFile.rotate();
      return tee(hostFile, terminal);
    },
  };
}

function tee(file: LogSink, terminal: LogSink | null): LogSink {
  if (terminal === null) {
    return file;
  }
  return {
    write(line) {
      file.write(line);
      terminal.write(line);
    },
  };
}

function openTerminal(): LogSink {
  process.stdout.on("error", () => null);
  return {
    write(line) {
      try {
        process.stdout.write(line.endsWith("\n") ? line : `${line}\n`);
      } catch {
        return;
      }
    },
  };
}
