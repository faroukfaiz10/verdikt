import { EventEmitter } from "node:events";
import { MessageChannel, type MessagePort } from "node:worker_threads";

import { postMessagePortMessage } from "@orpc/client/message-port";
import {
  ChannelPtyRuntimeAdapter,
  PTY_PROCESS_GONE,
} from "@repo/core/modules/pty/adapters/pty-runtime/channel-pty-runtime.adapter";
import { FakePtyScreenAdapter } from "@repo/core/modules/pty/adapters/pty-screen/fake-pty-screen.adapter";
import { FakePtyAdapter } from "@repo/core/modules/pty/adapters/pty/fake-pty.adapter";
import { PtyRunnerService } from "@repo/core/modules/pty/services/pty-runner/pty-runner.service";
import { FakeLoggerAdapter } from "@repo/core/test-utils/fake-adapters";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const WAIT_MS = 30;

function answeringChannel() {
  const channel = Object.assign(new EventEmitter(), {
    postMessage: vi.fn(),
    start: vi.fn(),
    close: vi.fn(),
  });
  channel.postMessage.mockImplementation((message: unknown) => {
    if (Reflect.get(Object(message), "type") !== "spawn") {
      return;
    }
    const requestId: unknown = Reflect.get(Object(message), "requestId");
    channel.emit("message", { data: { type: "spawned", requestId, pid: 4 } });
  });
  return channel;
}

function sentOfType(
  channel: ReturnType<typeof answeringChannel>,
  type: string,
): unknown[] {
  return channel.postMessage.mock.calls
    .map(([message]: unknown[]) => message)
    .filter((message) => Reflect.get(Object(message), "type") === type);
}

function requestIdOf(message: unknown): unknown {
  return Reflect.get(Object(message), "requestId");
}

function keepsProcessAlive(timer: unknown): boolean {
  const hasRef: unknown = Reflect.get(Object(timer), "hasRef");
  return typeof hasRef !== "function" || hasRef.call(timer) !== false;
}

function unresponsive(logger: FakeLoggerAdapter) {
  return logger.entries.filter(
    ({ message }) => message === "pty process unresponsive",
  );
}

function queuedMessagesRead(): Promise<void> {
  return new Promise((resolve) => {
    setImmediate(resolve);
  });
}

function portClosed(attachId: unknown) {
  return {
    data: { type: "port-closed", terminalId: "terminal-1", attachId },
  };
}

describe("ChannelPtyRuntimeAdapter", () => {
  const opened: MessagePort[] = [];

  afterEach(() => {
    for (const port of opened.splice(0)) {
      port.close();
    }
  });

  function ptyProcess(ptys: FakePtyAdapter): MessagePort {
    const link = new MessageChannel();
    opened.push(link.port1);
    void new PtyRunnerService(
      ptys,
      new FakePtyScreenAdapter(),
      new FakeLoggerAdapter(),
    ).serve(link.port2);
    return link.port1;
  }

  function spawnInput(terminalId = "terminal-1") {
    const page = new MessageChannel();
    opened.push(page.port1);
    return {
      terminalId,
      terminalPort: page.port2,
      command: "claude",
      args: [],
      cwd: "/",
      env: {},
      size: { cols: 80, rows: 24 },
      onPortClosed: () => {},
    };
  }

  it("resizes and disposes the pty in the pty process", async () => {
    const ptys = new FakePtyAdapter();
    const runtime = new ChannelPtyRuntimeAdapter(new FakeLoggerAdapter());
    runtime.connect(ptyProcess(ptys));

    const spawned = await runtime.spawn(spawnInput());
    spawned.resize({ cols: 120, rows: 40 });
    spawned.dispose();

    await vi.waitFor(() => {
      expect(ptys.spawned[0]).toMatchObject({
        size: { cols: 120, rows: 40 },
        disposed: true,
      });
    });
  });

  it("has the pty process answer the probe of a pty whose status reports are followed, and passes the reports on", async () => {
    const ptys = new FakePtyAdapter();
    const runtime = new ChannelPtyRuntimeAdapter(new FakeLoggerAdapter());
    runtime.connect(ptyProcess(ptys));
    const reports: string[] = [];

    await runtime.spawn({
      ...spawnInput(),
      onStatusReport: (report) => {
        reports.push(report);
      },
    });
    ptys.spawned[0]?.emit(
      "\u001B]7501;?\u0007\u001B]7501;state=idle:app=claude-code\u0007",
    );

    await vi.waitFor(() => {
      expect(reports).toEqual(["idle"]);
    });
    expect(ptys.spawned[0]?.written).toHaveLength(1);
  });

  it("follows no status report of a pty that asks for none", async () => {
    const ptys = new FakePtyAdapter();
    const runtime = new ChannelPtyRuntimeAdapter(new FakeLoggerAdapter());
    runtime.connect(ptyProcess(ptys));

    await runtime.spawn(spawnInput());
    ptys.spawned[0]?.emit("\u001B]7501;?\u0007");
    await queuedMessagesRead();

    expect(ptys.spawned[0]?.written).toEqual([]);
  });

  it("passes on the last screen of a pty that asks for it, before its exit", async () => {
    const ptys = new FakePtyAdapter();
    const runtime = new ChannelPtyRuntimeAdapter(new FakeLoggerAdapter());
    runtime.connect(ptyProcess(ptys));
    const events: string[] = [];

    const spawned = await runtime.spawn({
      ...spawnInput(),
      onLastScreen: (screen) => {
        events.push(`screen: ${screen}`);
      },
    });
    void spawned.exited.then(() => {
      events.push("exited");
    });
    ptys.spawned[0]?.emit("goodbye");
    ptys.spawned[0]?.exit({ code: 0, signal: null, error: null });

    await vi.waitFor(() => {
      expect(events).toEqual(["screen: goodbye", "exited"]);
    });
  });

  it("ends every pty in flight when the channel closes, and says so", async () => {
    const ptys = new FakePtyAdapter();
    const logger = new FakeLoggerAdapter();
    const runtime = new ChannelPtyRuntimeAdapter(logger);
    const channel = ptyProcess(ptys);
    runtime.connect(channel);
    const one = await runtime.spawn(spawnInput("terminal-1"));
    const two = await runtime.spawn(spawnInput("terminal-2"));

    channel.close();

    const gone = { code: null, signal: null, error: PTY_PROCESS_GONE };
    await expect(one.exited).resolves.toEqual(gone);
    await expect(two.exited).resolves.toEqual(gone);
    expect(logger.entries).toContainEqual(
      expect.objectContaining({
        message: "the pty process channel closed",
        fields: { running: 2 },
      }),
    );
  });

  it("ends the ptys of the channel a new one replaces", async () => {
    const ptys = new FakePtyAdapter();
    const runtime = new ChannelPtyRuntimeAdapter(new FakeLoggerAdapter());
    runtime.connect(ptyProcess(ptys));
    const old = await runtime.spawn(spawnInput("terminal-1"));

    runtime.connect(ptyProcess(ptys));
    const fresh = await runtime.spawn(spawnInput("terminal-2"));

    await expect(old.exited).resolves.toMatchObject({
      error: PTY_PROCESS_GONE,
    });
    expect(fresh.pid).toBe(ptys.spawned[1]?.pid);
  });

  it("waits for a channel that comes late", async () => {
    const ptys = new FakePtyAdapter();
    const runtime = new ChannelPtyRuntimeAdapter(new FakeLoggerAdapter(), {
      waitMs: 1000,
    });

    const spawning = runtime.spawn(spawnInput());
    runtime.connect(ptyProcess(ptys));

    const spawned = await spawning;
    expect(spawned.pid).toBe(ptys.spawned[0]?.pid);
  });

  it("fails a spawn that no channel reaches in time", async () => {
    const runtime = new ChannelPtyRuntimeAdapter(new FakeLoggerAdapter(), {
      waitMs: WAIT_MS,
    });

    await expect(runtime.spawn(spawnInput())).rejects.toThrow(
      `no pty process connected within ${String(WAIT_MS)} ms`,
    );
  });

  it("fails a spawn the pty process never answers once its channel closes", async () => {
    const runtime = new ChannelPtyRuntimeAdapter(new FakeLoggerAdapter());
    const silent = new MessageChannel();
    opened.push(silent.port2);
    runtime.connect(silent.port1);

    const spawning = runtime.spawn(spawnInput());
    silent.port2.close();

    await expect(spawning).rejects.toThrow(PTY_PROCESS_GONE);
  });

  it("fails a spawn the pty process does not answer in time, and ignores its late answer", async () => {
    const logger = new FakeLoggerAdapter();
    const runtime = new ChannelPtyRuntimeAdapter(logger, { waitMs: WAIT_MS });
    const silent = new MessageChannel();
    opened.push(silent.port2);
    runtime.connect(silent.port1);
    const request = Promise.withResolvers<unknown>();
    silent.port2.on("message", request.resolve);

    await expect(runtime.spawn(spawnInput())).rejects.toThrow(
      `the pty process did not answer within ${String(WAIT_MS)} ms`,
    );
    const requestId: unknown = Reflect.get(
      Object(await request.promise),
      "requestId",
    );
    postMessagePortMessage(silent.port2, {
      type: "spawned",
      requestId,
      pid: 4,
    });

    await vi.waitFor(() => {
      expect(logger.entries).toContainEqual(
        expect.objectContaining({
          message: "the pty process answered a request no one waits for",
        }),
      );
    });
  });

  it("logs and ignores what is not a pty process message", async () => {
    const logger = new FakeLoggerAdapter();
    const runtime = new ChannelPtyRuntimeAdapter(logger);
    const link = new MessageChannel();
    opened.push(link.port2);
    runtime.connect(link.port1);

    postMessagePortMessage(link.port2, { type: "spawned", pid: "4" });

    await vi.waitFor(() => {
      expect(logger.entries).toContainEqual(
        expect.objectContaining({
          message: "pty process message refused",
          fields: { kind: "object" },
        }),
      );
    });
  });

  it("sends nothing once the channel closed", async () => {
    const runtime = new ChannelPtyRuntimeAdapter(new FakeLoggerAdapter());
    const channel = Object.assign(new EventEmitter(), {
      postMessage: vi.fn(),
      start: vi.fn(),
      close: vi.fn(),
    });
    channel.postMessage.mockImplementation((message: unknown) => {
      const requestId: unknown = Reflect.get(Object(message), "requestId");
      channel.emit("message", { data: { type: "spawned", requestId, pid: 4 } });
    });
    runtime.connect(channel);
    const spawned = await runtime.spawn(spawnInput());
    channel.emit("close");
    channel.postMessage.mockClear();

    spawned.resize({ cols: 1, rows: 1 });
    spawned.dispose();

    expect(channel.postMessage).not.toHaveBeenCalled();
  });

  it("tells the owner of a port the page closed, and ignores a stale report of a port an attach already replaced", async () => {
    const runtime = new ChannelPtyRuntimeAdapter(new FakeLoggerAdapter());
    const channel = answeringChannel();
    runtime.connect(channel);
    const onPortClosed = vi.fn();
    const spawned = await runtime.spawn({ ...spawnInput(), onPortClosed });
    const again = new MessageChannel();
    opened.push(again.port1);

    channel.emit("message", portClosed(null));
    expect(onPortClosed).toHaveBeenCalledTimes(1);

    spawned.attach(again.port2);
    const [attach, ports]: unknown[] = channel.postMessage.mock.lastCall ?? [];
    const attachId: unknown = Reflect.get(Object(attach), "attachId");
    channel.emit("message", portClosed(null));
    channel.emit("message", portClosed("an attach long replaced"));
    expect(onPortClosed).toHaveBeenCalledTimes(1);
    channel.emit("message", portClosed(attachId));

    expect(onPortClosed).toHaveBeenCalledTimes(2);
    expect(attach).toEqual({
      type: "attach",
      terminalId: "terminal-1",
      attachId: expect.any(String),
    });
    expect(ports).toEqual([again.port2]);
  });

  it("ignores a closed port of a terminal it does not run", () => {
    const runtime = new ChannelPtyRuntimeAdapter(new FakeLoggerAdapter());
    const channel = answeringChannel();
    runtime.connect(channel);

    expect(() => channel.emit("message", portClosed(null))).not.toThrow();
  });

  it("closes the port of an attach once the channel closed", async () => {
    const runtime = new ChannelPtyRuntimeAdapter(new FakeLoggerAdapter());
    const channel = answeringChannel();
    runtime.connect(channel);
    const spawned = await runtime.spawn(spawnInput());
    channel.emit("close");
    channel.postMessage.mockClear();
    const again = new MessageChannel();
    let closed = false;
    again.port1.on("close", () => {
      closed = true;
    });

    spawned.attach(again.port2);

    await vi.waitFor(() => {
      expect(closed).toBe(true);
    });
    expect(channel.postMessage).not.toHaveBeenCalled();
  });

  describe("pasting", () => {
    it("pastes in the pty process and passes its outcome on", async () => {
      const ptys = new FakePtyAdapter();
      const runtime = new ChannelPtyRuntimeAdapter(new FakeLoggerAdapter());
      runtime.connect(ptyProcess(ptys));
      const spawned = await runtime.spawn(spawnInput());

      await expect(spawned.paste("hello")).resolves.toBe("not-bracketed");
      ptys.spawned[0]?.emit("\u001B[?2004h");
      await queuedMessagesRead();

      await expect(spawned.paste("hello\r")).resolves.toBe("pasted");
      expect(ptys.spawned[0]?.written).toEqual([
        "\u001B[200~hello\n\u001B[201~",
      ]);
    });

    it("fails a paste the pty process does not answer in time", async () => {
      const runtime = new ChannelPtyRuntimeAdapter(new FakeLoggerAdapter(), {
        waitMs: WAIT_MS,
      });
      const channel = answeringChannel();
      runtime.connect(channel);
      const spawned = await runtime.spawn(spawnInput());

      await expect(spawned.paste("hello")).rejects.toThrow(
        `the pty process did not answer within ${String(WAIT_MS)} ms`,
      );
      expect(sentOfType(channel, "paste")).toEqual([
        {
          type: "paste",
          requestId: expect.any(String),
          terminalId: "terminal-1",
          text: "hello",
        },
      ]);
    });

    it("fails a paste waiting for its answer when the pty process goes", async () => {
      const runtime = new ChannelPtyRuntimeAdapter(new FakeLoggerAdapter());
      const channel = answeringChannel();
      runtime.connect(channel);
      const spawned = await runtime.spawn(spawnInput());

      const pasting = spawned.paste("hello");
      channel.emit("close");

      await expect(pasting).rejects.toThrow(PTY_PROCESS_GONE);
    });

    it("answers gone without sending anything once the channel closed", async () => {
      const runtime = new ChannelPtyRuntimeAdapter(new FakeLoggerAdapter());
      const channel = answeringChannel();
      runtime.connect(channel);
      const spawned = await runtime.spawn(spawnInput());
      channel.emit("close");
      channel.postMessage.mockClear();

      await expect(spawned.paste("hello")).resolves.toBe("gone");
      expect(channel.postMessage).not.toHaveBeenCalled();
    });

    it("warns about a paste answer no one waits for", () => {
      const logger = new FakeLoggerAdapter();
      const runtime = new ChannelPtyRuntimeAdapter(logger);
      const channel = answeringChannel();
      runtime.connect(channel);

      channel.emit("message", {
        data: { type: "pasted", requestId: "nobody", outcome: "pasted" },
      });

      expect(logger.entries).toContainEqual(
        expect.objectContaining({
          message: "the pty process answered a request no one waits for",
          fields: { type: "pasted" },
        }),
      );
    });

    it("fails at once a request answered with the wrong type, and warns", async () => {
      const logger = new FakeLoggerAdapter();
      const runtime = new ChannelPtyRuntimeAdapter(logger);
      const channel = answeringChannel();
      runtime.connect(channel);
      const spawned = await runtime.spawn(spawnInput("terminal-1"));
      channel.postMessage.mockImplementation(() => {});
      const spawning = runtime.spawn(spawnInput("terminal-2"));
      const pasting = spawned.paste("hello");
      const spawnId = requestIdOf(sentOfType(channel, "spawn").at(-1));
      const pasteId = requestIdOf(sentOfType(channel, "paste").at(-1));

      channel.emit("message", {
        data: { type: "pasted", requestId: spawnId, outcome: "pasted" },
      });
      channel.emit("message", {
        data: { type: "spawned", requestId: pasteId, pid: 9 },
      });

      await expect(spawning).rejects.toThrow(
        "the pty process answered a spawn request with pasted",
      );
      await expect(pasting).rejects.toThrow(
        "the pty process answered a paste request with spawned",
      );
      expect(logger.entries).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            message: "the pty process answered a request with the wrong type",
            fields: { request: "spawn", type: "pasted" },
          }),
          expect.objectContaining({
            message: "the pty process answered a request with the wrong type",
            fields: { request: "paste", type: "spawned" },
          }),
        ]),
      );
    });

    it("keeps a spawn and a paste waiting together apart", async () => {
      const logger = new FakeLoggerAdapter();
      const runtime = new ChannelPtyRuntimeAdapter(logger);
      const channel = answeringChannel();
      runtime.connect(channel);
      const spawned = await runtime.spawn(spawnInput("terminal-1"));
      channel.postMessage.mockImplementation(() => {});
      const spawning = runtime.spawn(spawnInput("terminal-2"));
      const pasting = spawned.paste("hello");
      const spawnId = requestIdOf(sentOfType(channel, "spawn").at(-1));
      const pasteId = requestIdOf(sentOfType(channel, "paste").at(-1));

      channel.emit("message", {
        data: { type: "pasted", requestId: pasteId, outcome: "gone" },
      });
      channel.emit("message", {
        data: { type: "spawned", requestId: spawnId, pid: 5 },
      });

      await expect(spawning).resolves.toMatchObject({ pid: 5 });
      await expect(pasting).resolves.toBe("gone");
      expect(logger.entries.filter(({ level }) => level === "warn")).toEqual(
        [],
      );
    });
  });

  describe("watching the pty process's beats", () => {
    const SILENCE_MS = 6000;
    const BEAT = { data: { type: "beat" } };

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it("warns once the pty process stays silent, with how long and how many terminals run", async () => {
      const logger = new FakeLoggerAdapter();
      const runtime = new ChannelPtyRuntimeAdapter(logger, {
        silenceMs: SILENCE_MS,
      });
      runtime.connect(answeringChannel());
      await runtime.spawn(spawnInput("terminal-1"));
      await runtime.spawn(spawnInput("terminal-2"));

      vi.advanceTimersByTime(SILENCE_MS - 1);
      await queuedMessagesRead();
      expect(unresponsive(logger)).toEqual([]);
      vi.advanceTimersByTime(1);
      await queuedMessagesRead();

      expect(unresponsive(logger)).toEqual([
        {
          level: "warn",
          message: "pty process unresponsive",
          fields: { silentMs: SILENCE_MS, running: 2 },
        },
      ]);
    });

    it("does not warn while beats flow", () => {
      const logger = new FakeLoggerAdapter();
      const runtime = new ChannelPtyRuntimeAdapter(logger, {
        silenceMs: SILENCE_MS,
      });
      const channel = answeringChannel();
      runtime.connect(channel);

      for (let beat = 0; beat < 5; beat += 1) {
        vi.advanceTimersByTime(5000);
        channel.emit("message", BEAT);
      }

      expect(unresponsive(logger)).toEqual([]);
      expect(logger.messages("warn")).toEqual([]);
    });

    it("says when beats come back, then watches again", async () => {
      const logger = new FakeLoggerAdapter();
      const runtime = new ChannelPtyRuntimeAdapter(logger, {
        silenceMs: SILENCE_MS,
      });
      const channel = answeringChannel();
      runtime.connect(channel);
      vi.advanceTimersByTime(SILENCE_MS);
      await queuedMessagesRead();
      vi.advanceTimersByTime(3000);

      channel.emit("message", BEAT);
      channel.emit("message", BEAT);

      expect(
        logger.entries.filter(
          ({ message }) => message === "pty process responsive again",
        ),
      ).toEqual([
        {
          level: "info",
          message: "pty process responsive again",
          fields: { silentMs: SILENCE_MS + 3000 },
        },
      ]);
      vi.advanceTimersByTime(SILENCE_MS);
      await queuedMessagesRead();
      expect(unresponsive(logger)).toHaveLength(2);
    });

    it("stops watching once the channel closes, even if a late beat arrives", () => {
      const logger = new FakeLoggerAdapter();
      const runtime = new ChannelPtyRuntimeAdapter(logger, {
        silenceMs: SILENCE_MS,
      });
      const channel = answeringChannel();
      runtime.connect(channel);

      channel.emit("close");
      channel.emit("message", BEAT);
      vi.advanceTimersByTime(SILENCE_MS * 10);

      expect(unresponsive(logger)).toEqual([]);
      expect(vi.getTimerCount()).toBe(0);
    });

    it("watches only the channel that replaced the previous one", async () => {
      const logger = new FakeLoggerAdapter();
      const runtime = new ChannelPtyRuntimeAdapter(logger, {
        silenceMs: SILENCE_MS,
      });
      runtime.connect(answeringChannel());
      vi.advanceTimersByTime(SILENCE_MS - 1);
      runtime.connect(answeringChannel());

      vi.advanceTimersByTime(SILENCE_MS - 1);
      expect(unresponsive(logger)).toEqual([]);
      expect(vi.getTimerCount()).toBe(1);
      vi.advanceTimersByTime(1);
      await queuedMessagesRead();

      expect(unresponsive(logger)).toHaveLength(1);
    });

    it("reads a beat queued behind a blocked event loop before it warns, and keeps watching", async () => {
      const logger = new FakeLoggerAdapter();
      const runtime = new ChannelPtyRuntimeAdapter(logger, {
        silenceMs: SILENCE_MS,
      });
      const channel = answeringChannel();
      runtime.connect(channel);

      vi.advanceTimersByTime(SILENCE_MS + 2000);
      channel.emit("message", BEAT);
      await queuedMessagesRead();

      expect(logger.messages("warn")).toEqual([]);
      expect(logger.messages("info")).not.toContain(
        "pty process responsive again",
      );
      vi.advanceTimersByTime(SILENCE_MS);
      await queuedMessagesRead();
      expect(unresponsive(logger)).toEqual([
        {
          level: "warn",
          message: "pty process unresponsive",
          fields: { silentMs: SILENCE_MS, running: 0 },
        },
      ]);
    });

    it("does not warn when the channel closes while the warning waits for queued messages", async () => {
      const logger = new FakeLoggerAdapter();
      const runtime = new ChannelPtyRuntimeAdapter(logger, {
        silenceMs: SILENCE_MS,
      });
      const channel = answeringChannel();
      runtime.connect(channel);

      vi.advanceTimersByTime(SILENCE_MS);
      channel.emit("close");
      await queuedMessagesRead();

      expect(unresponsive(logger)).toEqual([]);
    });

    it("watches on a timer that keeps no process alive", () => {
      const timeout = vi.spyOn(globalThis, "setTimeout");

      new ChannelPtyRuntimeAdapter(new FakeLoggerAdapter(), {
        silenceMs: SILENCE_MS,
      }).connect(answeringChannel());

      expect(timeout).toHaveBeenCalledWith(expect.any(Function), SILENCE_MS);
      expect(keepsProcessAlive(timeout.mock.results[0]?.value)).toBe(false);
    });
  });
});
