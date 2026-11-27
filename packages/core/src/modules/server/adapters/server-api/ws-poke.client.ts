import type { LoggerPort } from "@repo/core/modules/logging/adapters/logger/logger.port";
import type {
  PokeClosure,
  PokeListener,
  PokeWatch,
} from "@repo/core/modules/server/adapters/server-api/server-api.port";
import type { RawData, WebSocket } from "ws";

export interface PokeModules {
  ws: typeof import("ws");
  poke: typeof import("@repo/server-contract/sync-poke");
  contract: typeof import("@repo/server-contract/index");
}

export interface WsPokeClientOptions {
  handshakeTimeoutMs: number;
  logger: Pick<LoggerPort, "warn">;
  loadModules?: () => Promise<PokeModules>;
}

export interface PokeKey {
  origin: string;
  token: string;
}

const UNAUTHORIZED = 401;

const UPGRADE_REQUIRED = 426;

const SERVICE_UNAVAILABLE = 503;

const RETRY_AFTER_SECONDS = /^\d+$/;

const ENDS_IN_GMT = / GMT$/;

function loadModules(): Promise<PokeModules> {
  return Promise.all([
    import("ws"),
    import("@repo/server-contract/sync-poke"),
    import("@repo/server-contract/index"),
  ]).then(([ws, poke, contract]) => ({ ws, poke, contract }));
}

function retryAfterMs(header: string | string[] | undefined): number | null {
  if (typeof header !== "string") {
    return null;
  }
  const value = header.trim();
  if (RETRY_AFTER_SECONDS.test(value)) {
    return Number(value) * 1000;
  }
  const at = ENDS_IN_GMT.test(value) ? Date.parse(value) : Number.NaN;
  return Number.isNaN(at) ? null : Math.max(0, at - Date.now());
}

function textOf(data: RawData): string {
  return Buffer.isBuffer(data) ? data.toString("utf8") : "";
}

class PokeConnection implements PokeWatch {
  private socket: WebSocket | null = null;
  private silence: NodeJS.Timeout | null = null;
  private opened = false;
  private ended = false;

  public constructor(
    private readonly listener: PokeListener,
    private readonly logger: Pick<LoggerPort, "warn">,
  ) {}

  public get open(): boolean {
    return !this.ended;
  }

  public attach(socket: WebSocket, modules: PokeModules): void {
    this.socket = socket;
    socket.on("unexpected-response", (_request, response) => {
      response.resume();
      if (response.statusCode === UPGRADE_REQUIRED) {
        this.logger.warn(
          "the server answered the poke socket 426: a proxy in front of the server may not pass WebSocket upgrades",
        );
      }
      this.end(
        response.statusCode === UNAUTHORIZED ? "signed-out" : "refused",
        response.statusCode === SERVICE_UNAVAILABLE
          ? retryAfterMs(response.headers["retry-after"])
          : null,
      );
      socket.terminate();
    });
    socket.on("open", () => {
      this.opened = true;
      this.hear(modules);
    });
    socket.on("ping", () => {
      this.hear(modules);
    });
    socket.on("message", (data: RawData) => {
      this.hear(modules);
      this.receive(textOf(data), modules);
    });
    socket.on("close", (code: number) => {
      this.quiet();
      this.closedWith(code, modules);
    });
    socket.on("error", () => null);
  }

  public close(): void {
    this.ended = true;
    this.quiet();
    this.socket?.terminate();
  }

  public end(why: PokeClosure, retryAfter: number | null = null): void {
    if (this.ended) {
      return;
    }
    this.ended = true;
    this.listener.closed(why, retryAfter);
  }

  private hear(modules: PokeModules): void {
    this.quiet();
    if (this.ended) {
      return;
    }
    this.silence = setTimeout(() => {
      this.silence = null;
      this.socket?.terminate();
    }, modules.poke.POKE_SILENCE_LIMIT_MS);
  }

  private quiet(): void {
    if (this.silence !== null) {
      clearTimeout(this.silence);
      this.silence = null;
    }
  }

  private receive(text: string, modules: PokeModules): void {
    if (this.ended) {
      return;
    }
    try {
      const frame = modules.poke.pokeFrameSchema.safeParse(JSON.parse(text));
      if (frame.success) {
        this.listener.poke(frame.data.seq);
      }
    } catch {
      return;
    }
  }

  private closedWith(code: number, modules: PokeModules): void {
    if (code === modules.poke.POKE_CLOSE_CODES.SIGNED_OUT) {
      this.end("signed-out");
      return;
    }
    this.end(this.opened ? "lost" : "unreachable");
  }
}

export class WsPokeClient {
  private loading: Promise<PokeModules> | null = null;

  public constructor(private readonly options: WsPokeClientOptions) {}

  public watch(key: PokeKey, listener: PokeListener): PokeWatch {
    const connection = new PokeConnection(listener, this.options.logger);
    this.load().then(
      (modules) => {
        this.connect({ key, connection, modules });
      },
      (error: unknown) => {
        this.options.logger.warn("the poke client could not be loaded", {
          err: error,
        });
        connection.end("unreachable");
      },
    );
    return connection;
  }

  private connect({
    key,
    connection,
    modules,
  }: {
    key: PokeKey;
    connection: PokeConnection;
    modules: PokeModules;
  }): void {
    if (!connection.open) {
      return;
    }
    try {
      const url = new URL(
        `${key.origin}${modules.contract.SERVER_API_PREFIX}${modules.poke.POKE_PATH}`,
      );
      url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
      connection.attach(
        new modules.ws.WebSocket(url, {
          headers: { authorization: `Bearer ${key.token}` },
          handshakeTimeout: this.options.handshakeTimeoutMs,
          maxPayload: modules.poke.POKE_MAX_PAYLOAD_BYTES,
        }),
        modules,
      );
    } catch (error) {
      this.options.logger.warn("the poke socket could not be made", {
        err: error,
      });
      connection.end("unreachable");
    }
  }

  private load(): Promise<PokeModules> {
    this.loading ??= (this.options.loadModules ?? loadModules)().catch(
      (error: unknown) => {
        this.loading = null;
        throw new Error("The poke client could not be loaded", {
          cause: error,
        });
      },
    );
    return this.loading;
  }
}
