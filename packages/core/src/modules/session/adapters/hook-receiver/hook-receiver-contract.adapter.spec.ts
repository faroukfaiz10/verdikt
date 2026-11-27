import { FakeHookReceiverAdapter } from "@repo/core/modules/session/adapters/hook-receiver/fake-hook-receiver.adapter";
import type {
  HookReceiverPort,
  HookReport,
} from "@repo/core/modules/session/adapters/hook-receiver/hook-receiver.port";
import { NodeHttpHookReceiverAdapter } from "@repo/core/modules/session/adapters/hook-receiver/node-http-hook-receiver.adapter";
import { afterEach, describe, expect, it, vi } from "vitest";

interface Receiver {
  port: HookReceiverPort;
  send: (input: {
    url: string;
    token: string;
    event: string;
    body: unknown;
  }) => Promise<void>;
}

function real(): Receiver {
  return {
    port: new NodeHttpHookReceiverAdapter(),
    send: async ({ url, token, event, body }) => {
      await fetch(`${url}/hook/${event}`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      });
    },
  };
}

function fake(): Receiver {
  const port = new FakeHookReceiverAdapter();
  return {
    port,
    send: ({ token, event, body }) => {
      port.deliver({ token, event, body });
      return Promise.resolve();
    },
  };
}

describe.each([
  ["NodeHttpHookReceiverAdapter", real],
  ["FakeHookReceiverAdapter", fake],
])("%s", (_name, make) => {
  let receiver: Receiver;

  afterEach(async () => {
    await receiver.port.close();
  });

  async function listening(): Promise<{
    url: string;
    reports: HookReport[];
  }> {
    receiver = make();
    const reports: HookReport[] = [];
    const url = await receiver.port.listen((report) => {
      reports.push(report);
    });
    return { url, reports };
  }

  it("listens on the loopback, once whatever how often it is asked", async () => {
    const { url } = await listening();

    expect(url).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/u);
    await expect(receiver.port.listen(() => undefined)).resolves.toBe(url);
  });

  it("delivers the reports of an admitted token, numbered from 1 in the order they came", async () => {
    const { url, reports } = await listening();
    receiver.port.admit("token-a");

    await receiver.send({
      url,
      token: "token-a",
      event: "UserPromptSubmit",
      body: { session_id: "s" },
    });
    await receiver.send({
      url,
      token: "token-a",
      event: "Stop",
      body: { session_id: "s" },
    });

    await vi.waitFor(() => {
      expect(reports).toHaveLength(2);
    });
    expect(reports).toEqual([
      {
        token: "token-a",
        n: 1,
        event: "UserPromptSubmit",
        body: { session_id: "s" },
        bytes: 18,
      },
      {
        token: "token-a",
        n: 2,
        event: "Stop",
        body: { session_id: "s" },
        bytes: 18,
      },
    ]);
  });

  it("numbers each token on its own", async () => {
    const { url, reports } = await listening();
    receiver.port.admit("token-a");
    receiver.port.admit("token-b");

    await receiver.send({ url, token: "token-a", event: "Stop", body: {} });
    await receiver.send({ url, token: "token-b", event: "Stop", body: {} });

    await vi.waitFor(() => {
      expect(reports.map(({ token, n }) => [token, n])).toEqual([
        ["token-a", 1],
        ["token-b", 1],
      ]);
    });
  });

  it("delivers nothing for a token it never admitted or revoked", async () => {
    const { url, reports } = await listening();
    receiver.port.admit("token-a");
    receiver.port.revoke("token-a");

    await receiver.send({ url, token: "token-a", event: "Stop", body: {} });
    await receiver.send({ url, token: "token-z", event: "Stop", body: {} });

    expect(reports).toEqual([]);
  });
});
