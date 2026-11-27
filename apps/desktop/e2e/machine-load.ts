import { availableParallelism, loadavg } from "node:os";

import { test } from "@playwright/test";

const BUSY_LOAD_PER_CORE = 1;

export function describeMachineLoad(): string {
  const [lastMinute = 0] = loadavg();
  const cores = availableParallelism();
  return `load ${lastMinute.toFixed(1)} over the last minute on ${String(cores)} cores`;
}

export function isMachineBusy(): boolean {
  const [lastMinute = 0] = loadavg();
  return lastMinute / availableParallelism() > BUSY_LOAD_PER_CORE;
}

export function annotateMachineLoad(): void {
  if (!isMachineBusy()) return;
  try {
    test.info().annotations.push({
      type: "busy machine",
      description: `${describeMachineLoad()}: a timing failure may come from the machine, not the code`,
    });
  } catch {
    return;
  }
}
