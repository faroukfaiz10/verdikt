import { MessageChannel, type MessagePort } from "node:worker_threads";

import { createORPCClient } from "@orpc/client";
import {
  postMessagePortMessage,
  RPCLink,
  type SupportedMessagePort,
} from "@orpc/client/message-port";
import { type ContractRouterClient, oc } from "@orpc/contract";
import { implement } from "@orpc/server";
import type { HostContext } from "@repo/host/rpc/host.router";
import { HostRpcServer, type ServerPort } from "@repo/host/rpc/rpc.server";
import { TERMINAL_PORT_FRAME } from "@repo/sdk/electron-bridge";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const contract = { ping: oc, hang: oc };

const unusedContext = {} as HostContext;

function bytesOf(data: unknown): unknown {
  if (typeof data === "string") {
    return new TextEncoder().encode(data).buffer;
  }
  if (data instanceof Uint8Array) {
    return data.slice().buffer;
  }
  return data;
}

function clientOver(
  port: SupportedMessagePort,
): ContractRouterClient<typeof contract> {
  return createORPCClient(new RPCLink({ port }));
}

function closeOf(port: MessagePort): { closed: boolean } {
  const seen = { closed: false };
  port.on("close", () => {
    seen.closed = true;
  });
  return seen;
}

describe("HostRpcServer", () => {
  let channel: MessageChannel;
  let failures: unknown[];
  let aborted: boolean;
  let hanging: boolean;
  let server: HostRpcServer;

  beforeEach(() => {
    channel = new MessageChannel();
    failures = [];
    aborted = false;
    hanging = false;
    const os = implement(contract);
    const router = os.router({
      ping: os.ping.handler(() => "pong"),
      hang: os.hang.handler(
        ({ signal }) =>
          new Promise((resolve) => {
            hanging = true;
            signal?.addEventListener("abort", () => {
              aborted = true;
              resolve(null);
            });
          }),
      ),
    });
    server = new HostRpcServer(router as never, (error) => {
      failures.push(error);
    });
  });

  afterEach(() => {
    channel.port1.close();
  });

  it("refuses a port it has no means to listen to", () => {
    const port = {
      postMessage: () => {},
      start: () => {},
      close: () => {},
      onMessage: { addListener: () => {} },
      onDisconnect: { addListener: () => {} },
    } satisfies ServerPort;

    expect(() => {
      server.connect(port, unusedContext);
    }).toThrow(TypeError);
  });

  it("answers a request that comes as an ArrayBuffer", async () => {
    server.connect(channel.port2, unusedContext);
    const real = channel.port1;
    const client = clientOver({
      postMessage: (data: unknown) => {
        postMessagePortMessage(real, bytesOf(data));
      },
      addEventListener: real.addEventListener.bind(real),
    });
    real.start();

    await expect(client.ping()).resolves.toBe("pong");
    expect(failures).toEqual([]);
  });

  it("closes a terminal port nobody takes, and reports it", async () => {
    server.connect(channel.port2, unusedContext);
    const terminal = new MessageChannel();
    const pageSide = closeOf(terminal.port1);

    channel.port1.postMessage(
      { type: TERMINAL_PORT_FRAME, terminalId: "unwanted" },
      [terminal.port2],
    );

    await vi.waitFor(() => {
      expect(pageSide.closed).toBe(true);
    });
    expect(failures).toHaveLength(1);
  });

  it("reports a message event that carries nothing", async () => {
    const inner = channel.port2;
    server.connect(
      {
        postMessage: (data: unknown) => {
          postMessagePortMessage(inner, data);
        },
        on: (event: string, listener: () => void) => {
          if (event === "message") {
            inner.on("message", () => {
              listener();
            });
          }
        },
        start: () => {
          inner.start();
        },
        close: () => {
          inner.close();
        },
      },
      unusedContext,
    );

    channel.port1.postMessage("dropped by the port");

    await vi.waitFor(() => {
      expect(failures).toEqual([
        new TypeError("an rpc frame is not text or bytes"),
      ]);
    });
  });

  it("aborts what is in flight when the port closes", async () => {
    server.connect(channel.port2, unusedContext);
    const client = clientOver(channel.port1);
    channel.port1.start();
    void client.hang().catch(() => null);
    await vi.waitFor(() => {
      expect(hanging).toBe(true);
    });

    channel.port1.close();

    await vi.waitFor(() => {
      expect(aborted).toBe(true);
    });
  });
});
