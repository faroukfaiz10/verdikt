import { Inject, Injectable } from "@nestjs/common";
import type { LoggerPort } from "@repo/core/modules/logging/adapters/logger/logger.port";
import { LoggingService } from "@repo/core/modules/logging/logging.service";
import type { PokeClosure } from "@repo/core/modules/server/adapters/server-api/server-api.port";
import { ServerService } from "@repo/core/modules/server/server.service";
import {
  SYNC_PORT,
  type PokeWatch,
  type SyncPort,
} from "@repo/core/modules/sync/adapters/sync/sync.port";

const CHECKED_ON: ReadonlySet<PokeClosure> = new Set(["signed-out", "lost"]);

interface Watched {
  ended: boolean;
  watch: PokeWatch | null;
  openedOn: number | null;
}

@Injectable()
export class SyncPokeService {
  private readonly logger: LoggerPort;
  private current: Watched | null = null;
  private highest = 0;
  private unpulled = false;
  private recovering = false;

  public constructor(
    @Inject(SYNC_PORT) private readonly sync: SyncPort,
    private readonly server: ServerService,
    logging: LoggingService,
  ) {
    this.logger = logging.child({ context: "sync" });
  }

  public get latestSeq(): number {
    return this.highest;
  }

  public pullDue(cursor: number): boolean {
    return this.unpulled || this.highest > cursor;
  }

  public pulled(): void {
    this.unpulled = false;
  }

  public open(wake: () => void): void {
    if (this.current !== null) {
      return;
    }
    const current: Watched = { ended: false, watch: null, openedOn: null };
    this.current = current;
    this.unpulled = true;
    current.watch = this.sync.watch({
      poke: (seq) => {
        if (current.ended) {
          return;
        }
        this.heard(current, seq);
        wake();
      },
      closed: (why) => {
        if (current.ended) {
          return;
        }
        this.end(current);
        this.closed(why);
      },
    });
  }

  public close(): void {
    this.highest = 0;
    this.unpulled = false;
    this.recovering = false;
    if (this.current === null) {
      return;
    }
    const current = this.current;
    this.end(current);
    current.watch?.close();
  }

  private heard(current: Watched, seq: number): void {
    this.highest = Math.max(this.highest, seq);
    if (current.openedOn === null) {
      current.openedOn = seq;
    } else if (seq > current.openedOn) {
      this.recovering = false;
    }
  }

  private end(current: Watched): void {
    current.ended = true;
    if (this.current === current) {
      this.current = null;
    }
  }

  private closed(why: PokeClosure): void {
    this.logger.info("the poke socket closed", { why });
    if (!CHECKED_ON.has(why)) {
      return;
    }
    if (this.recovering) {
      this.logger.info(
        "the poke socket a check reopened closed before it heard a change, so it stays closed until the next trigger",
        { why },
      );
      return;
    }
    this.recovering = true;
    this.server.check().catch((error: unknown) => {
      this.logger.warn("the server could not be checked", { err: error });
    });
  }
}
