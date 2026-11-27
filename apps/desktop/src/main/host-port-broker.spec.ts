import { EventEmitter } from "node:events";

import type { Logger } from "@repo/logging/logger";
import {
  HOST_EXTRA_PORT_MESSAGE,
  HOST_EXTRA_PORT_REQUEST,
  HOST_LOST_MESSAGE,
  HOST_PORT_MESSAGE,
  HOST_PORT_REQUEST,
  HOST_RESTART_REQUEST,
} from "@repo/sdk/electron-bridge";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { HostPortBroker } from "./host-port-broker.js";
import type { HostSupervisor } from "./host-supervisor.js";

const listen = vi.hoisted(() =>
  vi.fn<(channel: string, handler: (event: unknown) => void) => void>(),
);

vi.mock("electron", () => ({
  ipcMain: { on: listen },
  MessageChannelMain: class {
    public readonly port1 = { side: "host" };
    public readonly port2 = { side: "page" };
  },
}));

const ORIGIN = "verdikt-app://app";

type FakeContents = EventEmitter & {
  mainFrame: { origin: string };
  postMessage: ReturnType<typeof vi.fn>;
  send: ReturnType<typeof vi.fn>;
  isDestroyed: () => boolean;
};

function fakeContents(): FakeContents {
  return Object.assign(new EventEmitter(), {
    mainFrame: { origin: ORIGIN },
    postMessage: vi.fn(),
    send: vi.fn(),
    isDestroyed: () => false,
  });
}

describe("HostPortBroker", () => {
  let supervisor: {
    connect: ReturnType<typeof vi.fn>;
    pageGone: ReturnType<typeof vi.fn>;
    onRestartReady: (listener: () => void) => void;
    onLost: (listener: () => void) => void;
    isLost: ReturnType<typeof vi.fn<() => boolean>>;
    restart: ReturnType<typeof vi.fn>;
  };
  let restartHost: () => void;
  let loseHost: () => void;
  let broker: HostPortBroker;
  let logger: {
    warn: ReturnType<typeof vi.fn>;
    info: ReturnType<typeof vi.fn>;
  };
  let request: (contents: FakeContents, frame?: { origin: string }) => void;
  let askRestart: (contents: FakeContents, frame?: { origin: string }) => void;
  let requestExtra: (
    contents: FakeContents,
    frame?: { origin: string },
  ) => void;

  beforeEach(() => {
    listen.mockReset();
    restartHost = () => null;
    loseHost = () => null;
    supervisor = {
      connect: vi.fn(),
      pageGone: vi.fn(),
      onRestartReady: (listener) => {
        restartHost = listener;
      },
      onLost: (listener) => {
        loseHost = listener;
      },
      isLost: vi.fn(() => false),
      restart: vi.fn(),
    };
    logger = { warn: vi.fn(), info: vi.fn() };
    broker = new HostPortBroker({
      supervisor: supervisor as unknown as HostSupervisor,
      logger: logger as unknown as Logger,
      isTrustedOrigin: (origin) => origin === ORIGIN,
      extraPorts: true,
    });
    broker.listen();
    const handlerOf = (channel: string) =>
      listen.mock.calls.find(([name]) => name === channel)?.[1];
    request = (contents, frame = contents.mainFrame) => {
      handlerOf(HOST_PORT_REQUEST)?.({ sender: contents, senderFrame: frame });
    };
    requestExtra = (contents, frame = contents.mainFrame) => {
      handlerOf(HOST_EXTRA_PORT_REQUEST)?.({
        sender: contents,
        senderFrame: frame,
      });
    };
    askRestart = (contents, frame = contents.mainFrame) => {
      handlerOf(HOST_RESTART_REQUEST)?.({
        sender: contents,
        senderFrame: frame,
      });
    };
  });

  it("listens for the page's host port requests", () => {
    expect(listen).toHaveBeenCalledWith(
      HOST_PORT_REQUEST,
      expect.any(Function),
    );
  });

  it("gives the page a host port each time it asks", () => {
    const contents = fakeContents();

    request(contents);
    request(contents);

    expect(supervisor.connect).toHaveBeenCalledTimes(2);
    expect(contents.postMessage).toHaveBeenCalledWith(HOST_PORT_MESSAGE, null, [
      { side: "page" },
    ]);
  });

  it("logs each host port it gives, and of which kind", () => {
    const contents = fakeContents();

    request(contents);
    requestExtra(contents);

    expect(logger.info).toHaveBeenNthCalledWith(
      1,
      "gave the page a host port",
      {
        kind: "own",
      },
    );
    expect(logger.info).toHaveBeenNthCalledWith(
      2,
      "gave the page a host port",
      {
        kind: "extra",
      },
    );
  });

  it("logs no host port when the host is lost", () => {
    supervisor.isLost.mockReturnValue(true);

    request(fakeContents());

    expect(logger.info).not.toHaveBeenCalled();
  });

  it("gives every page it connected a new host port when the host restarts", () => {
    const first = fakeContents();
    const second = fakeContents();
    request(first);
    request(second);

    restartHost();

    expect(supervisor.connect).toHaveBeenCalledTimes(4);
    expect(first.postMessage).toHaveBeenCalledTimes(2);
    expect(second.postMessage).toHaveBeenCalledTimes(2);
  });

  it("tells the supervisor once that the page is gone when its contents are destroyed, and connects it no more", () => {
    const contents = fakeContents();
    request(contents);
    request(contents);

    contents.emit("destroyed");
    restartHost();

    expect(supervisor.pageGone).toHaveBeenCalledOnce();
    expect(supervisor.connect).toHaveBeenCalledTimes(2);
  });

  it("does not tell the supervisor about a page it refused", () => {
    const contents = fakeContents();

    request(contents, { origin: "https://elsewhere.example" });
    contents.emit("destroyed");

    expect(supervisor.connect).not.toHaveBeenCalled();
    expect(supervisor.pageGone).not.toHaveBeenCalled();
  });

  it("tells every connected page that the host is lost", () => {
    const first = fakeContents();
    const second = fakeContents();
    request(first);
    request(second);

    loseHost();

    expect(first.send).toHaveBeenCalledExactlyOnceWith(HOST_LOST_MESSAGE);
    expect(second.send).toHaveBeenCalledExactlyOnceWith(HOST_LOST_MESSAGE);
  });

  it("answers a page that asks for a port while the host is lost with the lost notice", () => {
    const contents = fakeContents();
    supervisor.isLost.mockReturnValue(true);

    request(contents);

    expect(supervisor.connect).not.toHaveBeenCalled();
    expect(contents.postMessage).not.toHaveBeenCalled();
    expect(contents.send).toHaveBeenCalledExactlyOnceWith(HOST_LOST_MESSAGE);
  });

  it("restarts the lost host when a trusted page asks", () => {
    const contents = fakeContents();
    supervisor.isLost.mockReturnValue(true);

    askRestart(contents);

    expect(supervisor.restart).toHaveBeenCalledOnce();
    expect(contents.postMessage).not.toHaveBeenCalled();
  });

  it("answers a restart asked while the host is not lost with a port, so the page never waits for nothing", () => {
    const contents = fakeContents();

    askRestart(contents);

    expect(supervisor.restart).not.toHaveBeenCalled();
    expect(supervisor.connect).toHaveBeenCalledOnce();
    expect(contents.postMessage).toHaveBeenCalledWith(HOST_PORT_MESSAGE, null, [
      { side: "page" },
    ]);
  });

  it("refuses a restart asked by an untrusted origin or a subframe", () => {
    const contents = fakeContents();

    askRestart(contents, { origin: "https://elsewhere.example" });
    askRestart(contents, { origin: ORIGIN });

    expect(supervisor.restart).not.toHaveBeenCalled();
  });

  it("gives a page an extra host port of its own, and leaves the page's own port alone", () => {
    const contents = fakeContents();
    request(contents);

    requestExtra(contents);

    expect(supervisor.connect).toHaveBeenCalledTimes(2);
    expect(contents.postMessage).toHaveBeenCalledTimes(2);
    expect(contents.postMessage).toHaveBeenNthCalledWith(
      1,
      HOST_PORT_MESSAGE,
      null,
      [{ side: "page" }],
    );
    expect(contents.postMessage).toHaveBeenNthCalledWith(
      2,
      HOST_EXTRA_PORT_MESSAGE,
      null,
      [{ side: "page" }],
    );
  });

  it("gives a new extra port, and a new own port, to a page that has both when the host restarts", () => {
    const contents = fakeContents();
    request(contents);
    requestExtra(contents);
    contents.postMessage.mockClear();

    restartHost();

    expect(contents.postMessage).toHaveBeenCalledTimes(2);
    expect(contents.postMessage).toHaveBeenCalledWith(HOST_PORT_MESSAGE, null, [
      { side: "page" },
    ]);
    expect(contents.postMessage).toHaveBeenCalledWith(
      HOST_EXTRA_PORT_MESSAGE,
      null,
      [{ side: "page" }],
    );
  });

  it("refuses an extra port asked by an untrusted origin, and connects a destroyed page's extra port no more", () => {
    const refused = fakeContents();
    const gone = fakeContents();
    requestExtra(refused, { origin: "https://elsewhere.example" });
    requestExtra(gone);
    gone.emit("destroyed");
    supervisor.connect.mockClear();

    restartHost();

    expect(refused.postMessage).not.toHaveBeenCalled();
    expect(supervisor.connect).not.toHaveBeenCalled();
    expect(supervisor.pageGone).not.toHaveBeenCalled();
  });

  it("listens for no extra port request unless the app runs under test", () => {
    listen.mockReset();

    new HostPortBroker({
      supervisor: supervisor as unknown as HostSupervisor,
      logger: { warn: vi.fn(), info: vi.fn() } as unknown as Logger,
      isTrustedOrigin: (origin) => origin === ORIGIN,
      extraPorts: false,
    }).listen();

    expect(listen).toHaveBeenCalledWith(
      HOST_PORT_REQUEST,
      expect.any(Function),
    );
    expect(listen).not.toHaveBeenCalledWith(
      HOST_EXTRA_PORT_REQUEST,
      expect.any(Function),
    );
  });

  it("follows a page holding both ports through one lifecycle, and tells the supervisor once it is gone", () => {
    const contents = fakeContents();
    request(contents);
    requestExtra(contents);
    requestExtra(contents);

    expect(contents.listenerCount("destroyed")).toBe(1);

    contents.emit("destroyed");
    supervisor.connect.mockClear();
    restartHost();

    expect(supervisor.pageGone).toHaveBeenCalledOnce();
    expect(supervisor.connect).not.toHaveBeenCalled();
  });

  it("tells only the page that holds its own port that the host is lost", () => {
    const window = fakeContents();
    const probe = fakeContents();
    request(window);
    requestExtra(window);
    requestExtra(probe);

    loseHost();

    expect(window.send).toHaveBeenCalledExactlyOnceWith(HOST_LOST_MESSAGE);
    expect(probe.send).not.toHaveBeenCalled();
  });
});
