import { sendSignal } from "@repo/core/libs/process/process-signal";
import { afterEach, describe, expect, it, vi } from "vitest";

function failingWith(code: string): () => true {
  return () => {
    throw Object.assign(new Error(code), { code });
  };
}

describe("sendSignal", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each([
    { pid: 0 },
    { pid: 1 },
    { pid: -1 },
    { pid: -5 },
    { pid: Number.NaN },
    { pid: 1.5 },
    { pgid: 0 },
    { pgid: 1 },
    { pgid: -1 },
    { pgid: -5 },
    { pgid: Number.NaN },
  ])("refuses %o without sending anything", (target) => {
    const kill = vi.spyOn(process, "kill").mockReturnValue(true);

    expect(sendSignal(target, "SIGKILL")).toBe("denied");
    expect(kill).not.toHaveBeenCalled();
  });

  it("signals the lowest allowed pid and group, a group through its negative id", () => {
    const kill = vi.spyOn(process, "kill").mockReturnValue(true);

    expect(sendSignal({ pid: 2 }, "SIGTERM")).toBe("sent");
    expect(sendSignal({ pgid: 2 }, "SIGKILL")).toBe("sent");
    expect(sendSignal({ pgid: 70_000 }, "SIGKILL")).toBe("sent");
    expect(sendSignal({ pgid: 70_001 }, "SIGHUP")).toBe("sent");

    expect(kill.mock.calls).toEqual([
      [2, "SIGTERM"],
      [-2, "SIGKILL"],
      [-70_000, "SIGKILL"],
      [-70_001, "SIGHUP"],
    ]);
  });

  it("reports a missing process as gone and any other failure as denied", () => {
    const kill = vi.spyOn(process, "kill");

    kill.mockImplementationOnce(failingWith("ESRCH"));
    expect(sendSignal({ pid: 2 }, "SIGTERM")).toBe("gone");

    kill.mockImplementationOnce(failingWith("EPERM"));
    expect(sendSignal({ pid: 2 }, "SIGTERM")).toBe("denied");
  });
});
