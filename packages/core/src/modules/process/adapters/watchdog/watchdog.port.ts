import type { ProcessTree } from "@repo/core/libs/process/process-tree";

export const WATCHDOG_PORT = Symbol("WATCHDOG_PORT");

export interface WatchdogLink {
  send(trees: ProcessTree[]): void;
}

export interface WatchdogPort {
  start(onExit: () => void): WatchdogLink;
}
