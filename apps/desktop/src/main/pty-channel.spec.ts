import type { MessagePortMain } from "electron";
import { describe, expect, it } from "vitest";

import {
  PtyChannel,
  type PtyChannelHost,
  type PtyChannelPtyProcess,
  runsPtyProcess,
} from "./pty-channel.js";

function fakePort(name: string): MessagePortMain {
  return { name } as unknown as MessagePortMain;
}

function portName(port: MessagePortMain): string {
  return String(Reflect.get(port, "name"));
}

type Side = {
  onReady(listener: () => void): void;
  onExit(listener: () => void): void;
  ready(): void;
  gone(): void;
};

function fakeSide(): Side {
  const ready: (() => void)[] = [];
  const gone: (() => void)[] = [];
  return {
    onReady: (listener) => ready.push(listener),
    onExit: (listener) => gone.push(listener),
    ready: () => {
      for (const listener of ready) listener();
    },
    gone: () => {
      for (const listener of gone) listener();
    },
  };
}

function channelWithLog(): { host: Side; pty: Side; sent: string[] } {
  const sent: string[] = [];
  let made = 0;
  const host = fakeSide();
  const pty = fakeSide();
  const hostSupervisor: PtyChannelHost = {
    onReady: (listener) => host.onReady(listener),
    onExit: (listener) => host.onExit(listener),
    linkPtyProcess: (port) => sent.push(`host <- ${portName(port)}`),
  };
  const ptyProcess: PtyChannelPtyProcess = {
    onReady: (listener) => pty.onReady(listener),
    onExit: (listener) => pty.onExit(listener),
    link: (port) => sent.push(`pty <- ${portName(port)}`),
    start: () => sent.push("start pty process"),
    suspend: () => {
      sent.push("suspend pty process");
      return Promise.resolve();
    },
  };
  const channel = new PtyChannel({
    host: hostSupervisor,
    ptyProcess,
    createChannel: () => {
      made += 1;
      return {
        port1: fakePort(`host-${String(made)}`),
        port2: fakePort(`pty-${String(made)}`),
      };
    },
  });
  channel.listen();
  return { host, pty, sent };
}

describe("PtyChannel", () => {
  it("links the host and the pty process once both are ready, whichever comes first", () => {
    const { host, pty, sent } = channelWithLog();

    pty.ready();
    expect(sent).toEqual([]);
    host.ready();

    expect(sent).toEqual([
      "start pty process",
      "host <- host-1",
      "pty <- pty-1",
    ]);
  });

  it("starts the pty process once the host is ready, and stops it when the host goes", () => {
    const { host, sent } = channelWithLog();

    host.ready();
    host.gone();

    expect(sent).toEqual(["start pty process", "suspend pty process"]);
  });

  it("gives each new generation of either side a channel of its own", () => {
    const { host, pty, sent } = channelWithLog();
    host.ready();
    pty.ready();

    pty.gone();
    pty.ready();
    host.gone();
    pty.gone();
    host.ready();
    pty.ready();

    expect(sent.filter((line) => line.startsWith("host <-"))).toEqual([
      "host <- host-1",
      "host <- host-2",
      "host <- host-3",
    ]);
    expect(sent.slice(-2)).toEqual(["host <- host-3", "pty <- pty-3"]);
  });

  it("does not link a new host to the pty process the old host's death is stopping", () => {
    const { host, pty, sent } = channelWithLog();
    host.ready();
    pty.ready();

    host.gone();
    host.ready();

    expect(sent.filter((line) => line.startsWith("host <-"))).toEqual([
      "host <- host-1",
    ]);
    pty.gone();
    pty.ready();
    expect(sent.slice(-2)).toEqual(["host <- host-2", "pty <- pty-2"]);
  });
});

describe("runsPtyProcess", () => {
  it("runs the pty process unless the host runs fake adapters", () => {
    expect(runsPtyProcess({})).toBe(true);
    expect(runsPtyProcess({ VERDIKT_HOST_ADAPTERS: "native" })).toBe(true);
    expect(runsPtyProcess({ VERDIKT_HOST_ADAPTERS: "fake" })).toBe(false);
  });
});
