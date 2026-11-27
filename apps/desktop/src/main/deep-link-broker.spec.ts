import { EventEmitter } from "node:events";

import { APP_LINK_MESSAGE, APP_LINK_REQUEST } from "@repo/sdk/electron-bridge";
import { beforeEach, describe, expect, it, type Mock, vi } from "vitest";

import { DeepLinkBroker } from "./deep-link-broker.js";

const listen = vi.hoisted(() =>
  vi.fn<(channel: string, handler: (event: unknown) => void) => void>(),
);

vi.mock("electron", () => ({
  ipcMain: { on: listen },
}));

const ORIGIN = "verdikt-app://app";

const JOIN = {
  kind: "join",
  server: "https://verdikt.northwind.dev",
  token: "k7Qm2x9RtVbA4nLp",
} as const;

const RESET = { ...JOIN, kind: "reset", token: "Zp4cW8sJ1uYd6HqE" } as const;

type FakeContents = EventEmitter & {
  mainFrame: { origin: string };
  send: Mock<(channel: string, link: unknown) => void>;
};

function fakeContents(): FakeContents {
  return Object.assign(new EventEmitter(), {
    mainFrame: { origin: ORIGIN },
    send: vi.fn<(channel: string, link: unknown) => void>(),
  });
}

function request(
  contents: FakeContents,
  frame: { origin: string } = contents.mainFrame,
): void {
  const handler = listen.mock.calls.find(
    ([channel]) => channel === APP_LINK_REQUEST,
  )?.[1];
  handler?.({ sender: contents, senderFrame: frame });
}

describe("DeepLinkBroker", () => {
  let broker: DeepLinkBroker;
  let warn: Mock<(message: string) => void>;

  beforeEach(() => {
    listen.mockReset();
    warn = vi.fn();
    broker = new DeepLinkBroker({
      logger: { warn },
      isTrustedOrigin: (origin) => origin === ORIGIN,
    });
    broker.listen();
  });

  function attached(): FakeContents {
    const contents = fakeContents();
    broker.attach(contents);
    return contents;
  }

  it("keeps a link offered before any page asks, and hands it to the first request once", () => {
    const contents = attached();

    broker.offer(JOIN);
    expect(contents.send).not.toHaveBeenCalled();
    request(contents);
    request(contents);

    expect(contents.send.mock.calls).toEqual([[APP_LINK_MESSAGE, JOIN]]);
  });

  it("sends a link at once to a page that listens", () => {
    const contents = attached();
    request(contents);

    broker.offer(JOIN);

    expect(contents.send.mock.calls).toEqual([[APP_LINK_MESSAGE, JOIN]]);
  });

  it("keeps only the last link offered while nobody listens", () => {
    const contents = attached();

    broker.offer(JOIN);
    broker.offer(RESET);
    request(contents);

    expect(contents.send.mock.calls).toEqual([[APP_LINK_MESSAGE, RESET]]);
  });

  it("ignores a request from a page it does not trust or from a subframe", () => {
    const contents = attached();
    broker.offer(JOIN);

    request(contents, { origin: "https://evil.example" });
    request(contents, { origin: ORIGIN });

    expect(contents.send).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it.each(["did-navigate", "render-process-gone", "destroyed"])(
    "stops treating the page as listening after %s, and hands the link to its next request",
    (gone) => {
      const contents = attached();
      request(contents);
      contents.emit(gone);

      broker.offer(JOIN);
      expect(contents.send).not.toHaveBeenCalled();
      request(contents);

      expect(contents.send.mock.calls).toEqual([[APP_LINK_MESSAGE, JOIN]]);
    },
  );
});
