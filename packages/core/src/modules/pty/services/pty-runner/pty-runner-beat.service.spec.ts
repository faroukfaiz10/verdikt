import { EventEmitter } from "node:events";

import { FakePtyScreenAdapter } from "@repo/core/modules/pty/adapters/pty-screen/fake-pty-screen.adapter";
import { FakePtyAdapter } from "@repo/core/modules/pty/adapters/pty/fake-pty.adapter";
import { PtyRunnerService } from "@repo/core/modules/pty/services/pty-runner/pty-runner.service";
import { FakeLoggerAdapter } from "@repo/core/test-utils/fake-adapters";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const BEAT_MS = 5000;

function hostChannel() {
  return Object.assign(new EventEmitter(), {
    postMessage: vi.fn(),
    start: vi.fn(),
    close: vi.fn(),
  });
}

function beatsSent(channel: ReturnType<typeof hostChannel>): number {
  return channel.postMessage.mock.calls.filter(
    ([message]: unknown[]) => Reflect.get(Object(message), "type") === "beat",
  ).length;
}

function keepsProcessAlive(timer: unknown): boolean {
  const hasRef: unknown = Reflect.get(Object(timer), "hasRef");
  return typeof hasRef !== "function" || hasRef.call(timer) !== false;
}

function serve(channel: ReturnType<typeof hostChannel>): Promise<void> {
  return new PtyRunnerService(
    new FakePtyAdapter(),
    new FakePtyScreenAdapter(),
    new FakeLoggerAdapter(),
    { beatMs: BEAT_MS },
  ).serve(channel);
}

describe("PtyRunnerService beating on the host's channel", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("sends a beat at each interval", () => {
    const channel = hostChannel();
    void serve(channel);

    vi.advanceTimersByTime(BEAT_MS - 1);
    expect(beatsSent(channel)).toBe(0);
    vi.advanceTimersByTime(1);
    expect(beatsSent(channel)).toBe(1);
    vi.advanceTimersByTime(BEAT_MS * 2);

    expect(beatsSent(channel)).toBe(3);
    expect(channel.postMessage).toHaveBeenCalledWith({ type: "beat" });
  });

  it("stops beating once the channel closes, and keeps no timer", async () => {
    const channel = hostChannel();
    const served = serve(channel);
    vi.advanceTimersByTime(BEAT_MS);

    channel.emit("close");
    await served;
    vi.advanceTimersByTime(BEAT_MS * 3);

    expect(beatsSent(channel)).toBe(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("beats on a timer that keeps no process alive", () => {
    const interval = vi.spyOn(globalThis, "setInterval");
    void serve(hostChannel());

    expect(keepsProcessAlive(interval.mock.results[0]?.value)).toBe(false);
  });
});
