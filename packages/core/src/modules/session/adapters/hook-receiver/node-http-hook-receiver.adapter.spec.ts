import { request } from "node:http";
import { setTimeout as sleep } from "node:timers/promises";

import type { HookReport } from "@repo/core/modules/session/adapters/hook-receiver/hook-receiver.port";
import {
  HOOK_BODY_LIMIT_BYTES,
  NodeHttpHookReceiverAdapter,
} from "@repo/core/modules/session/adapters/hook-receiver/node-http-hook-receiver.adapter";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const TOKEN = "a-token-of-the-start";
const ARRIVAL_SETTLES_MS = 50;

interface Answer {
  status: number;
  body: string;
}

interface Post {
  path?: string;
  method?: string;
  headers?: Record<string, string>;
  body?: string | Buffer;
}

describe("NodeHttpHookReceiverAdapter, on a real loopback", () => {
  let receiver: NodeHttpHookReceiverAdapter;
  let url: URL;
  let reports: HookReport[];

  async function listen(maxBodyBytes?: number): Promise<void> {
    receiver = new NodeHttpHookReceiverAdapter(
      maxBodyBytes === undefined ? {} : { maxBodyBytes },
    );
    reports = [];
    url = new URL(
      await receiver.listen((report) => {
        reports.push(report);
      }),
    );
    receiver.admit(TOKEN);
  }

  function post(input: Post = {}): Promise<Answer> {
    return new Promise((resolve, reject) => {
      const sent = request(
        {
          host: url.hostname,
          port: url.port,
          path: input.path ?? "/hook/Stop",
          method: input.method ?? "POST",
          headers: {
            host: url.host,
            "content-type": "application/json",
            authorization: `Bearer ${TOKEN}`,
            ...input.headers,
          },
        },
        (response) => {
          const chunks: Buffer[] = [];
          response.on("data", (chunk: Buffer) => chunks.push(chunk));
          response.on("end", () => {
            resolve({
              status: response.statusCode ?? 0,
              body: Buffer.concat(chunks).toString("utf8"),
            });
          });
        },
      );
      sent.on("error", reject);
      sent.end(input.body ?? '{"session_id":"s"}');
    });
  }

  beforeEach(async () => {
    await listen();
  });

  afterEach(async () => {
    await receiver.close();
  });

  it("answers an empty 200 and delivers the event named by the path", async () => {
    await expect(post({ path: "/hook/PreToolUse" })).resolves.toEqual({
      status: 200,
      body: "",
    });

    await vi.waitFor(() => {
      expect(reports).toEqual([
        {
          token: TOKEN,
          n: 1,
          event: "PreToolUse",
          body: { session_id: "s" },
          bytes: 18,
        },
      ]);
    });
  });

  it.each([
    {
      refused: "a method other than POST",
      input: { method: "PUT" },
      status: 405,
    },
    {
      refused: "a path other than /hook/<Event>",
      input: { path: "/hooks/Stop" },
      status: 404,
    },
    {
      refused: "an event that is not a word",
      input: { path: "/hook/Stop/../x" },
      status: 404,
    },
    {
      refused: "a body that is not JSON",
      input: { headers: { "content-type": "text/plain" } },
      status: 415,
    },
    {
      refused: "another Host",
      input: { headers: { host: "localhost:1" } },
      status: 403,
    },
    {
      refused: "an Origin, as a browser sends",
      input: { headers: { origin: "https://evil.example" } },
      status: 403,
    },
    {
      refused: "no token",
      input: { headers: { authorization: "" } },
      status: 403,
    },
    {
      refused: "a token it does not know",
      input: { headers: { authorization: "Bearer guessed" } },
      status: 403,
    },
  ])(
    "refuses $refused without a word, and delivers nothing",
    async ({ input, status }) => {
      await expect(post(input)).resolves.toEqual({ status, body: "" });

      expect(reports).toEqual([]);
    },
  );

  it("accepts a JSON content type with its charset", async () => {
    await post({
      headers: { "content-type": "application/json; charset=utf-8" },
    });

    await vi.waitFor(() => {
      expect(reports).toHaveLength(1);
    });
  });

  it("refuses a token once it is revoked", async () => {
    receiver.revoke(TOKEN);

    await expect(post()).resolves.toMatchObject({ status: 403 });
  });

  it("reads a body of 8 MiB whole", async () => {
    const text = "x".repeat(8 * 1024 * 1024);
    const body = JSON.stringify({ tool_response: text });

    await expect(post({ body })).resolves.toEqual({ status: 200, body: "" });

    await vi.waitFor(() => {
      expect(reports).toHaveLength(1);
    });
    expect(reports[0]?.bytes).toBe(Buffer.byteLength(body));
    expect(reports[0]?.body).toEqual({ tool_response: text });
  });

  it("caps a body at 32 MiB by default", () => {
    expect(HOOK_BODY_LIMIT_BYTES).toBe(32 * 1024 * 1024);
  });

  it("still delivers the event of a body past its cap, without the body", async () => {
    await receiver.close();
    await listen(64);
    const body = JSON.stringify({ tool_response: "y".repeat(100) });

    await expect(post({ body })).resolves.toEqual({ status: 200, body: "" });

    await vi.waitFor(() => {
      expect(reports).toEqual([
        {
          token: TOKEN,
          n: 1,
          event: "Stop",
          body: null,
          bytes: Buffer.byteLength(body),
        },
      ]);
    });
  });

  it("delivers the event of a body that is not readable JSON, without the body", async () => {
    await post({ body: '{"session_id": ' });

    await vi.waitFor(() => {
      expect(reports).toMatchObject([{ event: "Stop", body: null }]);
    });
  });

  it("numbers the reports as they arrive, not as their bodies end", async () => {
    const slow = request({
      host: url.hostname,
      port: url.port,
      path: "/hook/PreToolUse",
      method: "POST",
      headers: {
        host: url.host,
        "content-type": "application/json",
        authorization: `Bearer ${TOKEN}`,
      },
    });
    const slowAnswered = new Promise<void>((resolve) => {
      slow.on("response", (response) => {
        response.resume();
        response.on("end", resolve);
      });
    });
    slow.write('{"tool_input":');
    await sleep(ARRIVAL_SETTLES_MS);

    await post({ path: "/hook/PostToolUse" });
    await vi.waitFor(() => {
      expect(reports.map(({ event, n }) => [event, n])).toEqual([
        ["PostToolUse", 2],
      ]);
    });
    slow.end('"ls"}');
    await slowAnswered;

    await vi.waitFor(() => {
      expect(reports.map(({ event, n }) => [event, n])).toEqual([
        ["PostToolUse", 2],
        ["PreToolUse", 1],
      ]);
    });
  });

  it("listens no more once closed, and listens again when asked", async () => {
    await receiver.close();

    await expect(post()).rejects.toThrow(/ECONNREFUSED/u);
    const again = await receiver.listen(() => undefined);
    expect(again).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/u);
  });
});
