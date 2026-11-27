import type { ProcessExit } from "@repo/core/modules/process/adapters/process/process.port";

export const PTY_PORT = Symbol("PTY_PORT");

export interface PtySize {
  cols: number;
  rows: number;
}

export interface PtySpawnInput {
  command: string;
  args: string[];
  cwd: string;
  env: Record<string, string>;
  size: PtySize;
}

export interface Pty {
  readonly pid: number;
  readonly exited: Promise<ProcessExit>;
  write(text: string): void;
  resize(size: PtySize): void;
  onData(listener: (text: string) => void): void;
  pause(): void;
  resume(): void;
  dispose(): void;
}

export interface PtyPort {
  spawn(input: PtySpawnInput): Pty;
}
