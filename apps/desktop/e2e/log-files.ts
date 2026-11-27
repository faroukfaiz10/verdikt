import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export type LogFile = "main.log" | "host.log";

export type LogLine = Readonly<Record<string, unknown>>;

const POLL_MS = 100;

function readText(dir: string, file: LogFile): string {
  const path = join(dir, file);
  return existsSync(path) ? readFileSync(path, "utf8") : "";
}

function isLogLine(value: unknown): value is LogLine {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parse(text: string): LogLine[] {
  const lines: LogLine[] = [];
  for (const raw of text.split("\n")) {
    try {
      const value: unknown = JSON.parse(raw);
      if (isLogLine(value)) {
        lines.push(value);
      }
    } catch {
      continue;
    }
  }
  return lines;
}

export function readLog(dir: string, file: LogFile): LogLine[] {
  return parse(readText(dir, file));
}

export async function waitForLine(
  dir: string,
  {
    file,
    match: predicate,
    timeout = 15_000,
  }: { file: LogFile; match: (line: LogLine) => boolean; timeout?: number },
): Promise<LogLine> {
  const deadline = Date.now() + timeout;
  for (;;) {
    const found = readLog(dir, file).find(predicate);
    if (found) {
      return found;
    }
    if (Date.now() > deadline) {
      const text = readText(dir, file);
      throw new Error(
        `no line of ${join(dir, file)} matched within ${timeout} ms; it holds:\n${text || "(missing or empty)"}`,
      );
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
}

export function stringField(line: LogLine, key: string): string | null {
  const value = line[key];
  return typeof value === "string" ? value : null;
}

export function numberField(line: LogLine, key: string): number | null {
  const value = line[key];
  return typeof value === "number" ? value : null;
}

export function requireNumberField(line: LogLine, key: string): number {
  const value = numberField(line, key);
  if (value === null) {
    throw new Error(`no number \`${key}\` in ${JSON.stringify(line)}`);
  }
  return value;
}

export function pidsSaying(userData: string, message: string): number[] {
  return readLog(join(userData, "logs"), "main.log")
    .filter((line) => line.service === "main" && line.msg === message)
    .map((line) => requireNumberField(line, "pid"));
}

export function lastPid(userData: string, message: string): number {
  const pid = pidsSaying(userData, message).at(-1);
  if (pid === undefined) {
    throw new Error(`main.log never said "${message}"`);
  }
  return pid;
}
