import { Injectable } from "@nestjs/common";
import { LoggingService } from "@repo/core/modules/logging/logging.service";
import { SecretStoreService } from "@repo/core/modules/secret-store/secret-store.service";
import { SESSION_JSON } from "@repo/core/modules/server/domain/server/server.catalog";
import type {
  ServerIncompatibility,
  ServerSession,
} from "@repo/core/modules/server/domain/server/server.types";

const SESSION_SECRET = "server-session";

export interface KeptSession {
  session: ServerSession;
  incompatibility: ServerIncompatibility | null;
}

export interface SessionWrite {
  kept: KeptSession;
  current: () => boolean;
  onKept: (() => void) | null;
}

export type SessionWritten = "kept" | "unkept" | "dropped";

@Injectable()
export class SessionSecretService {
  private writing: Promise<unknown> = Promise.resolve();

  public constructor(
    private readonly secrets: SecretStoreService,
    private readonly logger: LoggingService,
  ) {}

  public async read(): Promise<KeptSession | null> {
    const text = await this.secrets.get(SESSION_SECRET);
    if (text === null) {
      return null;
    }
    try {
      const { incompatibility, ...session } = SESSION_JSON.parse(text);
      return { session, incompatibility };
    } catch (error) {
      this.logger.warn("the kept server session could not be read", {
        err: error,
      });
      return null;
    }
  }

  public write({
    kept,
    current,
    onKept,
  }: SessionWrite): Promise<SessionWritten> {
    return this.inTurn(async () => {
      if (!current()) {
        return "dropped";
      }
      const written = await this.secrets.set(
        SESSION_SECRET,
        SESSION_JSON.stringify({
          ...kept.session,
          incompatibility: kept.incompatibility,
        }),
      );
      if (!current()) {
        return "dropped";
      }
      if (!written) {
        return "unkept";
      }
      if (onKept !== null) {
        onKept();
      }
      return "kept";
    });
  }

  public forget(): Promise<void> {
    return this.inTurn(() => this.secrets.forget(SESSION_SECRET));
  }

  private inTurn<Result>(write: () => Promise<Result>): Promise<Result> {
    const run = this.writing.then(write);
    this.writing = run.catch(() => undefined);
    return run;
  }
}
