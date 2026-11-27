import { createServer, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import type { Duplex } from "node:stream";

import type {
  PokeClosure,
  PokeListener,
  PokeWatch,
} from "@repo/core/modules/server/adapters/server-api/server-api.port";
import { WsPokeClient } from "@repo/core/modules/server/adapters/server-api/ws-poke.client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type WebSocket, WebSocketServer } from "ws";

const TOKEN = "s3cr3t-session-token";

const POKE_PATH = "/api/v1/sync/poke/v1";

const WAIT_MS = 5_000;

type Upgrade = (request: IncomingMessage, socket: Duplex) => void;

class Heard implements PokeListener {
  public readonly seqs: number[] = [];
  public readonly closings: PokeClosure[] = [];
  public readonly waits: (number | null)[] = [];

  public poke(seq: number): void {
    this.seqs.push(seq);
  }

  public closed(why: PokeClosure, retryAfterMs: number | null): void {
    this.closings.push(why);
    this.waits.push(retryAfterMs);
  }
}

class Warned {
  public readonly warnings: { message: string; fields: unknown }[] = [];

  public warn(message: string, fields?: Record<string, unknown>): void {
    this.warnings.push({ message, fields });
  }
}

async function until(found: () => boolean): Promise<void> {
  const deadline = Date.now() + WAIT_MS;
  while (!found()) {
    if (Date.now() > deadline) {
      throw new Error("the condition never held");
    }
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
}

async function untilByIo(found: () => boolean): Promise<void> {
  const deadline = performance.now() + WAIT_MS;
  while (!found()) {
    if (performance.now() > deadline) {
      throw new Error("the condition never held");
    }
    await new Promise((resolve) => setImmediate(resolve));
  }
}

async function ping(socket: WebSocket): Promise<void> {
  let ponged = false;
  socket.once("pong", () => {
    ponged = true;
  });
  socket.ping();
  await untilByIo(() => ponged);
}

function refuse(status: number, headers = ""): Upgrade {
  return (_request, socket) => {
    socket.end(
      `HTTP/1.1 ${String(status)} Refused\r\n${headers}Content-Length: 0\r\n\r\n`,
    );
  };
}

describe("WsPokeClient", () => {
  let server: Server;
  let sockets: WebSocketServer;
  let origin: string;
  let upgrade: Upgrade | null;
  let accepted: WebSocket[];
  let requests: IncomingMessage[];
  let logger: Warned;

  beforeEach(async () => {
    logger = new Warned();
    upgrade = null;
    accepted = [];
    requests = [];
    sockets = new WebSocketServer({ noServer: true });
    server = createServer();
    server.on("upgrade", (request: IncomingMessage, socket: Duplex) => {
      requests.push(request);
      if (upgrade !== null) {
        upgrade(request, socket);
        return;
      }
      sockets.handleUpgrade(
        request,
        socket,
        Buffer.alloc(0),
        (socketOpened) => {
          accepted.push(socketOpened);
        },
      );
    });
    await new Promise<void>((resolve) =>
      server.listen(0, "127.0.0.1", resolve),
    );
    const { port } = server.address() as AddressInfo;
    origin = `http://127.0.0.1:${String(port)}`;
  });

  afterEach(async () => {
    vi.useRealTimers();
    for (const socket of accepted) {
      socket.terminate();
    }
    sockets.close();
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  });

  function watch(heard: Heard, key = { origin, token: TOKEN }) {
    return new WsPokeClient({ handshakeTimeoutMs: 2_000, logger }).watch(
      key,
      heard,
    );
  }

  async function openSilently(
    heard: Heard,
  ): Promise<{ socket: WebSocket; watched: PokeWatch }> {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const watched = watch(heard);
    await untilByIo(() => accepted.length === 1);
    const socket = accepted[0] as WebSocket;
    socket.send(JSON.stringify({ seq: 1 }));
    await untilByIo(() => heard.seqs.length === 1);
    return { socket, watched };
  }

  it("opens the poke path with the session token and relays each sequence", async () => {
    const heard = new Heard();
    watch(heard);
    await until(() => accepted.length === 1);
    accepted[0]?.send(JSON.stringify({ seq: 4 }));
    accepted[0]?.send("not json");
    accepted[0]?.send(JSON.stringify({ seq: "five" }));
    accepted[0]?.send(JSON.stringify({ seq: 6 }));
    await until(() => heard.seqs.length === 2);
    expect(requests[0]?.url).toBe(POKE_PATH);
    expect(requests[0]?.headers.authorization).toBe(`Bearer ${TOKEN}`);
    expect(heard.seqs).toEqual([4, 6]);
    expect(heard.closings).toEqual([]);
  });

  it("says signed-out when the server closes the socket with 4401", async () => {
    const heard = new Heard();
    watch(heard);
    await until(() => accepted.length === 1);
    accepted[0]?.close(4401);
    await until(() => heard.closings.length === 1);
    expect(heard.closings).toEqual(["signed-out"]);
  });

  it("says signed-out when the upgrade is refused with 401", async () => {
    upgrade = refuse(401);
    const heard = new Heard();
    watch(heard);
    await until(() => heard.closings.length === 1);
    expect(heard.closings).toEqual(["signed-out"]);
  });

  it("says refused when the upgrade is refused otherwise", async () => {
    upgrade = refuse(503);
    const heard = new Heard();
    watch(heard);
    await until(() => heard.closings.length === 1);
    expect(heard.closings).toEqual(["refused"]);
  });

  it("says refused with the wait a 503 names in seconds in its Retry-After", async () => {
    upgrade = refuse(503, "Retry-After: 7\r\n");
    const heard = new Heard();
    watch(heard);
    await until(() => heard.closings.length === 1);
    expect([heard.closings, heard.waits]).toEqual([["refused"], [7000]]);
  });

  it("says refused with the wait a 503 names as a date in its Retry-After", async () => {
    const at = new Date(Date.now() + 30_000).toUTCString();
    upgrade = refuse(503, `Retry-After: ${at}\r\n`);
    const heard = new Heard();
    watch(heard);
    await until(() => heard.closings.length === 1);
    expect(heard.waits[0]).toBeGreaterThan(25_000);
    expect(heard.waits[0]).toBeLessThanOrEqual(30_000);
  });

  it.each(["", "Retry-After: soon\r\n", "Retry-After: -3\r\n"])(
    "names no wait when a 503 has no Retry-After it can read (%j)",
    async (headers) => {
      upgrade = refuse(503, headers);
      const heard = new Heard();
      watch(heard);
      await until(() => heard.closings.length === 1);
      expect(heard.waits).toEqual([null]);
    },
  );

  it("names no wait on a closure that is not a refusal", async () => {
    const heard = new Heard();
    watch(heard);
    await until(() => accepted.length === 1);
    accepted[0]?.terminate();
    await until(() => heard.closings.length === 1);
    expect(heard.waits).toEqual([null]);
  });

  it("says refused when the server answers 426, and warns that a proxy may not pass the upgrade", async () => {
    upgrade = refuse(426);
    const heard = new Heard();
    watch(heard);
    await until(() => heard.closings.length === 1);
    expect(heard.closings).toEqual(["refused"]);
    expect(logger.warnings).toEqual([
      {
        message:
          "the server answered the poke socket 426: a proxy in front of the server may not pass WebSocket upgrades",
        fields: undefined,
      },
    ]);
  });

  it("warns of nothing when the upgrade is refused otherwise", async () => {
    upgrade = refuse(503);
    const heard = new Heard();
    watch(heard);
    await until(() => heard.closings.length === 1);
    expect(logger.warnings).toEqual([]);
  });

  it("says lost when an open socket drops", async () => {
    const heard = new Heard();
    watch(heard);
    await until(() => accepted.length === 1);
    accepted[0]?.terminate();
    await until(() => heard.closings.length === 1);
    expect(heard.closings).toEqual(["lost"]);
  });

  it("says unreachable when nothing listens, and logs nothing of the network", async () => {
    const heard = new Heard();
    watch(heard, { origin: "http://127.0.0.1:1", token: TOKEN });
    await until(() => heard.closings.length === 1);
    expect(heard.closings).toEqual(["unreachable"]);
    expect(logger.warnings).toEqual([]);
  });

  it("says unreachable when the client cannot load, and logs why", async () => {
    const heard = new Heard();
    const missing = new Error("no ws");
    new WsPokeClient({
      handshakeTimeoutMs: 2_000,
      logger,
      loadModules: () => Promise.reject(missing),
    }).watch({ origin, token: TOKEN }, heard);
    await until(() => heard.closings.length === 1);
    expect(heard.closings).toEqual(["unreachable"]);
    expect(logger.warnings).toEqual([
      {
        message: "the poke client could not be loaded",
        fields: {
          err: expect.objectContaining({ cause: missing }) as unknown,
        },
      },
    ]);
  });

  it("says unreachable when the socket cannot be made, and logs why", async () => {
    const heard = new Heard();
    watch(heard, { origin: "not a url", token: TOKEN });
    await until(() => heard.closings.length === 1);
    expect(heard.closings).toEqual(["unreachable"]);
    expect(logger.warnings).toEqual([
      {
        message: "the poke socket could not be made",
        fields: { err: expect.any(TypeError) as unknown },
      },
    ]);
  });

  describe("when the server falls silent", () => {
    const SILENCE_LIMIT_MS = 75_000;

    it("says lost when the server sends nothing for 75 seconds", async () => {
      const heard = new Heard();
      await openSilently(heard);

      vi.advanceTimersByTime(SILENCE_LIMIT_MS - 1);
      await new Promise((resolve) => setImmediate(resolve));
      expect(heard.closings).toEqual([]);

      vi.advanceTimersByTime(1);
      await untilByIo(() => heard.closings.length === 1);
      expect(heard.closings).toEqual(["lost"]);
    });

    it("waits 75 seconds again from each ping", async () => {
      const heard = new Heard();
      const { socket } = await openSilently(heard);

      vi.advanceTimersByTime(60_000);
      await ping(socket);
      vi.advanceTimersByTime(60_000);
      await ping(socket);
      vi.advanceTimersByTime(SILENCE_LIMIT_MS - 1);
      await new Promise((resolve) => setImmediate(resolve));
      expect(heard.closings).toEqual([]);

      vi.advanceTimersByTime(1);
      await untilByIo(() => heard.closings.length === 1);
      expect(heard.closings).toEqual(["lost"]);
    });

    it("waits 75 seconds again from each poke", async () => {
      const heard = new Heard();
      const { socket } = await openSilently(heard);

      vi.advanceTimersByTime(60_000);
      socket.send(JSON.stringify({ seq: 2 }));
      await untilByIo(() => heard.seqs.length === 2);
      vi.advanceTimersByTime(SILENCE_LIMIT_MS - 1);
      await new Promise((resolve) => setImmediate(resolve));
      expect(heard.closings).toEqual([]);

      vi.advanceTimersByTime(1);
      await untilByIo(() => heard.closings.length === 1);
      expect(heard.closings).toEqual(["lost"]);
    });

    it("says nothing once the caller closed the watch, however long it waits", async () => {
      const heard = new Heard();
      const { watched } = await openSilently(heard);
      watched.close();

      vi.advanceTimersByTime(SILENCE_LIMIT_MS * 2);
      await new Promise((resolve) => setImmediate(resolve));
      expect(vi.getTimerCount()).toBe(0);
      expect(heard.closings).toEqual([]);
    });
  });

  it("says nothing more once the caller closed the watch", async () => {
    const heard = new Heard();
    const watched = watch(heard);
    await until(() => accepted.length === 1);
    watched.close();
    accepted[0]?.send(JSON.stringify({ seq: 9 }));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(heard.seqs).toEqual([]);
    expect(heard.closings).toEqual([]);
  });

  it("never opens a socket when closed before the client loaded", async () => {
    const heard = new Heard();
    watch(heard).close();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(requests).toEqual([]);
    expect(heard.closings).toEqual([]);
  });
});
