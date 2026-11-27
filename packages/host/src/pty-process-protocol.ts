import { messageType } from "@repo/host/host-protocol";

export const PTY_PROCESS_CHANNEL = "verdikt:pty:channel";
export const PTY_PROCESS_SHUTDOWN = "verdikt:pty:shutdown";
export const PTY_PROCESS_READY = "verdikt:pty:ready";

export const PTY_PROCESS_SERVICE = "pty";

export type ParentToPtyProcessMessage =
  | { type: typeof PTY_PROCESS_CHANNEL }
  | { type: typeof PTY_PROCESS_SHUTDOWN };

export type PtyProcessToParentMessage = {
  type: typeof PTY_PROCESS_READY;
  pid: number;
};

export function isParentToPtyProcessMessage(
  value: unknown,
): value is ParentToPtyProcessMessage {
  const type = messageType(value);
  return type === PTY_PROCESS_CHANNEL || type === PTY_PROCESS_SHUTDOWN;
}

export function isPtyProcessToParentMessage(
  value: unknown,
): value is PtyProcessToParentMessage {
  return (
    messageType(value) === PTY_PROCESS_READY &&
    typeof Reflect.get(Object(value), "pid") === "number"
  );
}
