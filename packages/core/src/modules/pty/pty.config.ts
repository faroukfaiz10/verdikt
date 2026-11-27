export const PTY_INPUT_MAX_CHARS = 65_536;

export function isAcknowledgement(frame: unknown): frame is number {
  return Number.isSafeInteger(frame) && Number(frame) >= 0;
}

export function isAcceptedInput(frame: unknown): frame is string {
  return typeof frame === "string" && frame.length <= PTY_INPUT_MAX_CHARS;
}

export function isVisibility(frame: unknown): frame is { visible: boolean } {
  return (
    typeof frame === "object" &&
    frame !== null &&
    typeof Reflect.get(frame, "visible") === "boolean"
  );
}
