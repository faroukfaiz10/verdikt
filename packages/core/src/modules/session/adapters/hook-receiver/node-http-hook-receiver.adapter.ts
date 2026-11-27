import { createHash, timingSafeEqual } from "node:crypto";
import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from "node:http";

import type {
  HookReceiverPort,
  OnHookReport,
} from "@repo/core/modules/session/adapters/hook-receiver/hook-receiver.port";

const HOST = "127.0.0.1";
const HOOK_PATH = /^\/hook\/([A-Za-z]+)$/u;
const BEARER = /^Bearer (\S+)$/u;
const JSON_TYPE = /^application\/json\s*(?:;.*)?$/iu;

export const HOOK_BODY_LIMIT_BYTES = 32 * 1024 * 1024;

export interface NodeHttpHookReceiverOptions {
  maxBodyBytes?: number;
}

interface AdmittedToken {
  digest: Buffer;
  n: number;
}

interface Arrival {
  token: string;
  n: number;
  event: string;
}

function digestOf(token: string): Buffer {
  return createHash("sha256").update(token).digest();
}

function bodyOf(chunks: readonly Buffer[]): unknown {
  try {
    const parsed: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    return parsed;
  } catch {
    return null;
  }
}

export class NodeHttpHookReceiverAdapter implements HookReceiverPort {
  private readonly tokens = new Map<string, AdmittedToken>();
  private readonly maxBodyBytes: number;
  private listening: Promise<string> | null = null;
  private server: Server | null = null;
  private host: string | null = null;
  private onReport: OnHookReport | null = null;

  public constructor(options: NodeHttpHookReceiverOptions = {}) {
    this.maxBodyBytes = options.maxBodyBytes ?? HOOK_BODY_LIMIT_BYTES;
  }

  public listen(onReport: OnHookReport): Promise<string> {
    this.onReport = onReport;
    this.listening ??= this.open().catch((error: unknown) => {
      this.listening = null;
      throw error;
    });
    return this.listening;
  }

  public admit(token: string): void {
    this.tokens.set(token, { digest: digestOf(token), n: 0 });
  }

  public revoke(token: string): void {
    this.tokens.delete(token);
  }

  public async close(): Promise<void> {
    const { server } = this;
    this.server = null;
    this.listening = null;
    this.onReport = null;
    if (server === null) {
      return;
    }
    server.closeAllConnections();
    await new Promise<void>((resolve) => {
      server.close(() => {
        resolve();
      });
    });
  }

  private open(): Promise<string> {
    const server = createServer((request, response) => {
      this.receive(request, response);
    });
    return new Promise((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, HOST, () => {
        server.off("error", reject);
        const address = server.address();
        if (address === null || typeof address === "string") {
          server.close();
          reject(new Error("the hook receiver has no port"));
          return;
        }
        server.unref();
        this.server = server;
        this.host = `${HOST}:${String(address.port)}`;
        resolve(`http://${this.host}`);
      });
    });
  }

  private receive(request: IncomingMessage, response: ServerResponse): void {
    const arrival = this.arrivalOf(request);
    if (typeof arrival === "number") {
      response.writeHead(arrival, { "content-length": "0" }).end();
      request.resume();
      return;
    }
    const chunks: Buffer[] = [];
    let bytes = 0;
    let kept = true;
    request.on("data", (chunk: Buffer) => {
      bytes += chunk.length;
      if (kept && bytes <= this.maxBodyBytes) {
        chunks.push(chunk);
      } else {
        kept = false;
        chunks.length = 0;
      }
    });
    request.on("end", () => {
      response.writeHead(200, { "content-length": "0" }).end();
      this.onReport?.({
        ...arrival,
        body: kept ? bodyOf(chunks) : null,
        bytes,
      });
    });
  }

  private arrivalOf(request: IncomingMessage): Arrival | number {
    if (request.method !== "POST") {
      return 405;
    }
    const event = HOOK_PATH.exec(request.url ?? "")?.[1] ?? null;
    if (event === null) {
      return 404;
    }
    if (!JSON_TYPE.test(request.headers["content-type"] ?? "")) {
      return 415;
    }
    if (
      request.headers.host !== this.host ||
      request.headers.origin !== undefined
    ) {
      return 403;
    }
    const token = this.admittedToken(request.headers.authorization ?? "");
    const admitted = token === null ? null : (this.tokens.get(token) ?? null);
    if (token === null || admitted === null) {
      return 403;
    }
    admitted.n += 1;
    return { token, n: admitted.n, event };
  }

  private admittedToken(authorization: string): string | null {
    const candidate = BEARER.exec(authorization)?.[1] ?? null;
    if (candidate === null) {
      return null;
    }
    const digest = digestOf(candidate);
    let found: string | null = null;
    for (const [token, admitted] of this.tokens) {
      if (timingSafeEqual(admitted.digest, digest)) {
        found = token;
      }
    }
    return found;
  }
}
