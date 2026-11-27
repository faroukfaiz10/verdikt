import {
  isParentToPtyProcessMessage,
  isPtyProcessToParentMessage,
  PTY_PROCESS_CHANNEL,
  PTY_PROCESS_READY,
  PTY_PROCESS_SHUTDOWN,
} from "@repo/host/pty-process-protocol";
import { describe, expect, it } from "vitest";

describe("the pty process protocol", () => {
  it("accepts the channel and the shutdown from main, and nothing else", () => {
    expect(isParentToPtyProcessMessage({ type: PTY_PROCESS_CHANNEL })).toBe(
      true,
    );
    expect(isParentToPtyProcessMessage({ type: PTY_PROCESS_SHUTDOWN })).toBe(
      true,
    );
    expect(isParentToPtyProcessMessage({ type: PTY_PROCESS_READY })).toBe(
      false,
    );
    expect(isParentToPtyProcessMessage(PTY_PROCESS_CHANNEL)).toBe(false);
  });

  it("accepts a ready message only with a numeric pid", () => {
    expect(
      isPtyProcessToParentMessage({ type: PTY_PROCESS_READY, pid: 7 }),
    ).toBe(true);
    expect(
      isPtyProcessToParentMessage({ type: PTY_PROCESS_READY, pid: "7" }),
    ).toBe(false);
    expect(
      isPtyProcessToParentMessage({ type: PTY_PROCESS_CHANNEL, pid: 7 }),
    ).toBe(false);
    expect(isPtyProcessToParentMessage(null)).toBe(false);
  });
});
