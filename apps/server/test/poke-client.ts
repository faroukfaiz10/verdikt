import { SERVER_API_PREFIX } from "@repo/server-contract/index";
import { POKE_PATH, pokeFrameSchema } from "@repo/server-contract/sync-poke";
import { WebSocket } from "ws";

const WAIT_MS = 10_000;

export interface PokeRefusal {
  status: number | null;
  retryAfter: string | null;
}

export interface PokeConnection {
  token: string | null;
  autoPong: boolean;
  path: string;
}

export function pokeUrl(baseUrl: string, path = POKE_PATH): string {
  return `${baseUrl.replace(/^http/u, "ws")}${SERVER_API_PREFIX}${path}`;
}

function socketOf(
  baseUrl: string,
  { token, autoPong, path }: PokeConnection,
): WebSocket {
  return new WebSocket(pokeUrl(baseUrl, path), {
    headers: token === null ? {} : { authorization: `Bearer ${token}` },
    autoPong,
  });
}

export async function until(
  found: () => boolean,
  what = "the condition",
): Promise<void> {
  const deadline = Date.now() + WAIT_MS;
  while (!found()) {
    if (Date.now() > deadline) {
      throw new Error(`${what} never held`);
    }
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

export function pokeRefusal(
  baseUrl: string,
  connection: Partial<PokeConnection> = {},
): Promise<PokeRefusal> {
  return new Promise((resolve, reject) => {
    const socket = socketOf(baseUrl, {
      token: null,
      autoPong: true,
      path: POKE_PATH,
      ...connection,
    });
    socket.on("unexpected-response", (_request, response) => {
      resolve({
        status: response.statusCode ?? null,
        retryAfter: response.headers["retry-after"] ?? null,
      });
      response.resume();
    });
    socket.on("open", () => {
      socket.terminate();
      reject(new Error("the poke socket opened"));
    });
    socket.on("error", () => null);
  });
}

export class PokeClient {
  public readonly seqs: number[] = [];

  public closedWith: number | null = null;

  public constructor(public readonly socket: WebSocket) {
    socket.on("message", (data: Buffer) => {
      this.seqs.push(pokeFrameSchema.parse(JSON.parse(String(data))).seq);
    });
    socket.on("close", (code) => {
      this.closedWith = code;
    });
  }

  public async poked(seq: number): Promise<void> {
    await until(() => this.seqs.includes(seq), `a poke at ${seq}`);
  }

  public async closed(): Promise<number> {
    await until(() => this.closedWith !== null, "the socket's close");
    return this.closedWith ?? 0;
  }

  public close(): void {
    this.socket.terminate();
  }
}

export async function openPokeClient(
  baseUrl: string,
  connection: Partial<PokeConnection> & { token: string },
): Promise<PokeClient> {
  const socket = socketOf(baseUrl, {
    autoPong: true,
    path: POKE_PATH,
    ...connection,
  });
  const client = new PokeClient(socket);
  await new Promise((resolve, reject) => {
    socket.on("open", resolve);
    socket.on("error", reject);
  });
  return client;
}
