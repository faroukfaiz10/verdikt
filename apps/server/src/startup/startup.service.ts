import { Injectable, type OnApplicationShutdown } from "@nestjs/common";
import { DatabaseService } from "@repo/core/modules/database/database.service";
import { LoggingService } from "@repo/core/modules/logging/logging.service";
import { sql } from "kysely";

import { AccountsService } from "~/accounts/accounts.service";
import { AuthService } from "~/auth/auth.service";
import { DocumentsService } from "~/documents/documents.service";
import { reachDatabase } from "~/startup/reach-database";
import { SyncService } from "~/sync/sync.service";

const SORTING_COLLATION = "C";

@Injectable()
export class StartupService implements OnApplicationShutdown {
  private complete = false;

  readonly #shutdown = new AbortController();

  public constructor(
    private readonly database: DatabaseService,
    private readonly auth: AuthService,
    private readonly accounts: AccountsService,
    private readonly sync: SyncService,
    private readonly documents: DocumentsService,
    private readonly logger: LoggingService,
  ) {}

  public async run(): Promise<void> {
    try {
      await reachDatabase({
        probe: () => sql`select 1`.execute(this.database.forTables<unknown>()),
        onRetry: (error, retryInMs) => {
          this.logger.warn("the database cannot be reached yet", {
            err: error,
            retryInMs,
          });
        },
        signal: this.#shutdown.signal,
      });
      await this.database.migrate();
      await this.documents.ensureBlobStore();
      await this.auth.start();
      await this.accounts.ensureOrganization();
      await this.sync.startPoke();
      await this.warnAboutCollation();
      await this.accounts.ensureFirstAdminLink();
    } catch (error) {
      if (this.#shutdown.signal.aborted) {
        return;
      }
      this.logger.error("server startup failed", { err: error });
      throw error;
    }
    this.complete = true;
    this.logger.info("server ready");
  }

  public onApplicationShutdown(): void {
    this.#shutdown.abort();
  }

  public isComplete(): boolean {
    return this.complete;
  }

  private async warnAboutCollation(): Promise<void> {
    const { rows } = await sql<{
      collation: string;
    }>`select datcollate as collation from pg_database where datname = current_database()`.execute(
      this.database.forTables<unknown>(),
    );
    const collation = rows[0]?.collation ?? null;
    if (collation !== SORTING_COLLATION) {
      this.logger.warn(
        `The database sorts text with the ${String(collation)} collation, not C: create it with POSTGRES_INITDB_ARGS="--locale=C", as the compose file does, so that an upgrade of the system's locales never reorders an index (ADR-0032).`,
      );
    }
  }
}
