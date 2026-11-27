import { StringDecoder } from "node:string_decoder";

import { HOST_SERVICE } from "@repo/host/host-protocol";
import { keptLength, redact, REDACTED, redactText } from "@repo/logging/redact";

export const HOST_LINE_MAX_LENGTH = 64 * 1024;

const PRIVATE_KEY_MAX_LINES = 256;
const PRIVATE_KEY_BEGIN = /-----BEGIN [A-Z ]{0,40}PRIVATE KEY(?: BLOCK)?-----/;
const PRIVATE_KEY_END = /-----END [A-Z ]{0,40}PRIVATE KEY(?: BLOCK)?-----/;

export type HostStream = "stdout" | "stderr";

export type LineSplitter = {
  push(chunk: Buffer): void;
  end(): void;
};

export function splitLines(onLine: (line: string) => void): LineSplitter {
  const decoder = new StringDecoder("utf8");
  let rest = "";
  let dropped = 0;
  const flush = (line: string): void => {
    const trimmed = line.endsWith("\r") ? line.slice(0, -1) : line;
    if (trimmed.length > 0) {
      onLine(trimmed);
    }
  };
  const take = (piece: string): void => {
    if (dropped > 0) {
      dropped += piece.length;
      return;
    }
    rest += piece;
    if (rest.length > HOST_LINE_MAX_LENGTH) {
      const kept = keptLength(rest, HOST_LINE_MAX_LENGTH);
      flush(rest.slice(0, kept));
      dropped = rest.length - kept;
      rest = "";
    }
  };
  const endLine = (): void => {
    if (dropped > 0) {
      onLine(`[TRUNCATED ${String(dropped)}]`);
      dropped = 0;
      return;
    }
    flush(rest);
    rest = "";
  };
  const emit = (text: string): void => {
    let start = 0;
    let end = text.indexOf("\n", start);
    while (end !== -1) {
      take(text.slice(start, end));
      endLine();
      start = end + 1;
      end = text.indexOf("\n", start);
    }
    take(text.slice(start));
  };
  return {
    push(chunk) {
      emit(decoder.write(chunk));
    },
    end() {
      emit(`${decoder.end()}\n`);
    },
  };
}

export type HostLogLineOptions = {
  stream: HostStream;
  run: string;
  time: Date;
  service?: string;
};

export function hostLogLine(
  line: string,
  { stream, run, time, service = HOST_SERVICE }: HostLogLineOptions,
): string {
  const object = parseJsonObject(line);
  if (object !== null) {
    return JSON.stringify(redact(object));
  }
  return JSON.stringify({
    level: stream === "stderr" ? "warn" : "info",
    time: time.toISOString(),
    service,
    run,
    msg: redactText(line),
  });
}

function parseJsonObject(line: string): object | null {
  if (!line.startsWith("{")) {
    return null;
  }
  try {
    const value: unknown = JSON.parse(line);
    return typeof value === "object" && value !== null && !Array.isArray(value)
      ? value
      : null;
  } catch {
    return null;
  }
}

export function hidePrivateKeys(
  onLine: (line: string) => void,
): (line: string) => void {
  let hiddenLines = 0;
  let inKey = false;
  return (line) => {
    if (inKey) {
      hiddenLines += 1;
      inKey =
        !PRIVATE_KEY_END.test(line) && hiddenLines < PRIVATE_KEY_MAX_LINES;
      onLine(REDACTED);
      return;
    }
    inKey = PRIVATE_KEY_BEGIN.test(line) && !PRIVATE_KEY_END.test(line);
    hiddenLines = 0;
    onLine(line);
  };
}
