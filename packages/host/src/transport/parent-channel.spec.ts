import {
  HOST_CONNECT,
  HOST_SHUTDOWN,
  isParentToHostMessage,
} from "@repo/host/host-protocol";
import {
  createParentChannel,
  ParentWatch,
} from "@repo/host/transport/parent-channel";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const PARENT_PID = 4242;

class FakeProcessTable {
  public parentPid = PARENT_PID;
  public readonly alive = new Set([PARENT_PID]);

  public killParent(): void {
    this.alive.delete(PARENT_PID);
  }
}

class FakeTimer {
  public tick: (() => void) | null = null;
  public intervalMs: number | null = null;
  public stopped = false;

  public repeat = (tick: () => void, intervalMs: number) => {
    this.tick = tick;
    this.intervalMs = intervalMs;
    return { stop: () => (this.stopped = true) };
  };

  public fire(): void {
    this.tick?.();
  }
}

function watchWith(table: FakeProcessTable, timer: FakeTimer): ParentWatch {
  return new ParentWatch({
    intervalMs: 250,
    readParentPid: () => table.parentPid,
    isAlive: (pid) => table.alive.has(pid),
    repeat: timer.repeat,
  });
}

describe("ParentWatch", () => {
  it("polls at its interval and stays quiet while the parent lives", () => {
    const table = new FakeProcessTable();
    const timer = new FakeTimer();
    const lost = vi.fn();

    watchWith(table, timer).onLost(lost);
    timer.fire();
    timer.fire();

    expect(timer.intervalMs).toBe(250);
    expect(lost).not.toHaveBeenCalled();
    expect(timer.stopped).toBe(false);
  });

  it("reports the loss once the process is reparented", () => {
    const table = new FakeProcessTable();
    const timer = new FakeTimer();
    const lost = vi.fn();
    watchWith(table, timer).onLost(lost);

    table.parentPid = 1;
    timer.fire();
    timer.fire();

    expect(lost).toHaveBeenCalledOnce();
    expect(timer.stopped).toBe(true);
  });

  it("reports the loss when the parent is gone but the pid is unchanged", () => {
    const table = new FakeProcessTable();
    const timer = new FakeTimer();
    const lost = vi.fn();
    watchWith(table, timer).onLost(lost);

    table.killParent();
    timer.fire();

    expect(lost).toHaveBeenCalledOnce();
  });

  it("compares against the parent it saw when it was created", () => {
    const table = new FakeProcessTable();
    const watch = watchWith(table, new FakeTimer());

    table.parentPid = 7;
    table.alive.add(7);

    expect(watch.isLost()).toBe(true);
  });
});

type Deliver = (message: unknown) => void;

const WATCH_MS = 1000;
const realSend = process.send?.bind(process);

function errno(code: string): Error {
  return Object.assign(new Error(code), { code });
}

function electronParent(): Deliver {
  let listener: ((event: { data: unknown; ports: [] }) => void) | null = null;
  Reflect.set(process, "parentPort", {
    on: (_event: string, added: NonNullable<typeof listener>) => {
      listener = added;
    },
    postMessage: () => undefined,
  });
  return (data) => listener?.({ data, ports: [] });
}

function forkParent(): Deliver {
  const inherited = process.listeners("message");
  Reflect.deleteProperty(process, "parentPort");
  Reflect.set(process, "send", () => true);
  return (message) => {
    for (const listener of process.listeners("message")) {
      if (!inherited.includes(listener)) listener(message, undefined);
    }
  };
}

describe.each([
  ["electron", electronParent],
  ["fork", forkParent],
])("createParentChannel under a %s parent", (_name, parent) => {
  let onMessage: NodeJS.MessageListener[];
  let onDisconnect: NodeJS.DisconnectListener[];

  beforeEach(() => {
    vi.useFakeTimers();
    onMessage = process.listeners("message");
    onDisconnect = process.listeners("disconnect");
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    Reflect.deleteProperty(process, "parentPort");
    Reflect.set(process, "send", realSend);
    for (const listener of process.listeners("message")) {
      if (!onMessage.includes(listener)) process.off("message", listener);
    }
    for (const listener of process.listeners("disconnect")) {
      if (!onDisconnect.includes(listener)) {
        process.off("disconnect", listener);
      }
    }
  });

  it("passes on protocol messages and drops any other", () => {
    const deliver = parent();
    const listener = vi.fn();
    createParentChannel(isParentToHostMessage).onMessage(listener);

    deliver({ type: "verdikt:host:unknown" });
    deliver("noise");
    deliver({ type: HOST_CONNECT });
    deliver({ type: HOST_SHUTDOWN });

    expect(listener.mock.calls.map(([message]) => message)).toEqual([
      { type: HOST_CONNECT },
      { type: HOST_SHUTDOWN },
    ]);
  });

  it("keeps a parent it may not signal, and loses one that is gone", () => {
    parent();
    const kill = vi.spyOn(process, "kill");
    const lost = vi.fn();
    createParentChannel(isParentToHostMessage).onParentLost(lost);

    kill.mockImplementation(() => {
      throw errno("EPERM");
    });
    vi.advanceTimersByTime(WATCH_MS);
    expect(lost).not.toHaveBeenCalled();

    kill.mockImplementation(() => {
      throw errno("ESRCH");
    });
    vi.advanceTimersByTime(WATCH_MS);
    expect(lost).toHaveBeenCalledOnce();
  });
});
