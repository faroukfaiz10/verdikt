import {
  FIRST_USER_PID,
  type ProcessSignal,
  type SignalOutcome,
  type SignalTarget,
} from "@repo/core/libs/process/process-tree";

export function sendSignal(
  target: SignalTarget,
  signal: ProcessSignal,
): SignalOutcome {
  const id = "pid" in target ? target.pid : target.pgid;
  if (!Number.isInteger(id) || id < FIRST_USER_PID) {
    return "denied";
  }
  const pid = "pid" in target ? id : -id;
  try {
    process.kill(pid, signal);
    return "sent";
  } catch (error) {
    const code: unknown =
      error instanceof Error ? Reflect.get(error, "code") : null;
    return code === "ESRCH" ? "gone" : "denied";
  }
}
