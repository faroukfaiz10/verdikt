import { type Kysely, PostgresAdapter, SqliteAdapter, sql } from "kysely";
import {
  DEFAULT_MIGRATION_TABLE,
  type Migration,
  type MigrationResult,
  Migrator,
} from "kysely/migration";

export type Migrations = Readonly<Record<string, Migration>>;

export interface MigrationState {
  executed: string[];
  pending: string[];
}

export class MigrationFailedError extends Error {
  public readonly results: readonly MigrationResult[];

  public constructor(cause: unknown, results: readonly MigrationResult[]) {
    const failed = results.find((result) => result.status === "Error");
    super(
      `Migration ${failed?.migrationName ?? "(unknown)"} failed: ${String(cause)}`,
      { cause },
    );
    this.results = results;
  }
}

export class DatabaseFromNewerVersionError extends Error {
  public readonly unknownMigrations: readonly string[];

  public constructor(unknownMigrations: readonly string[]) {
    super(
      `The database was written by a newer version of Verdikt: it holds migrations this version does not know (${unknownMigrations.join(", ")}). Update Verdikt to open it.`,
    );
    this.name = "DatabaseFromNewerVersionError";
    this.unknownMigrations = unknownMigrations;
  }
}

export class ForeignKeyViolationError extends Error {
  public readonly violations: readonly unknown[];

  public constructor(violations: readonly unknown[]) {
    super(
      `Migrations left ${violations.length} rows that break a foreign key: ${JSON.stringify(violations)}`,
    );
    this.violations = violations;
  }
}

type ForeignKeysPragma = { foreign_keys: number };

const DEFAULT_POSTGRES_LOCK_TIMEOUT = "5s";

interface DatabaseMigratorOptions {
  postgresLockTimeout?: string;
}

export class DatabaseMigrator {
  readonly #db: Kysely<any>;
  readonly #migrations: Migrations;
  readonly #postgresLockTimeout: string;

  public constructor(
    db: Kysely<any>,
    migrations: Migrations,
    options: DatabaseMigratorOptions = {},
  ) {
    this.#db = db;
    this.#migrations = migrations;
    this.#postgresLockTimeout =
      options.postgresLockTimeout ?? DEFAULT_POSTGRES_LOCK_TIMEOUT;
  }

  public state(): Promise<MigrationState> {
    return this.#readState(this.#db);
  }

  public async pending(): Promise<string[]> {
    const { pending } = await this.state();
    return pending;
  }

  public async migrateToLatest(): Promise<string[]> {
    const { adapter } = this.#db.getExecutor();
    if (adapter instanceof SqliteAdapter) {
      return this.#db
        .connection()
        .execute((connection) => this.#migrateSqlite(connection));
    }
    if (adapter instanceof PostgresAdapter) {
      return this.#db
        .connection()
        .execute((connection) => this.#migratePostgres(connection));
    }
    await this.#readState(this.#db);
    return this.#run(this.#db);
  }

  async #migratePostgres(connection: Kysely<any>): Promise<string[]> {
    await sql`select set_config('lock_timeout', ${this.#postgresLockTimeout}, false)`.execute(
      connection,
    );
    try {
      await this.#readState(connection);
      return await this.#run(connection);
    } finally {
      await sql`reset lock_timeout`.execute(connection);
    }
  }

  async #migrateSqlite(connection: Kysely<any>): Promise<string[]> {
    const {
      rows: [previous],
    } = await sql<ForeignKeysPragma>`pragma foreign_keys`.execute(connection);
    await sql`pragma foreign_keys = off`.execute(connection);
    try {
      await sql`begin immediate`.execute(connection);
      try {
        await this.#readState(connection);
        const applied = await this.#run(connection);
        const { rows: violations } =
          await sql`pragma foreign_key_check`.execute(connection);
        if (violations.length > 0) {
          throw new ForeignKeyViolationError(violations);
        }
        await sql`commit`.execute(connection);
        return applied;
      } catch (error) {
        await sql`rollback`.execute(connection);
        throw error;
      }
    } finally {
      await sql
        .raw(`pragma foreign_keys = ${previous?.foreign_keys === 0 ? 0 : 1}`)
        .execute(connection);
    }
  }

  async #run(db: Kysely<any>): Promise<string[]> {
    const { error, results = [] } = await new Migrator({
      db,
      provider: {
        getMigrations: () => Promise.resolve({ ...this.#migrations }),
      },
    }).migrateToLatest();
    if (error !== undefined) {
      throw new MigrationFailedError(error, results);
    }

    return results
      .filter((result) => result.status === "Success")
      .map((result) => result.migrationName);
  }

  async #readState(db: Kysely<any>): Promise<MigrationState> {
    const executed = await this.#executed(db);
    const known = Object.keys(this.#migrations).toSorted();
    const unknown = executed.filter((name) => !known.includes(name));
    if (unknown.length > 0) {
      throw new DatabaseFromNewerVersionError(unknown);
    }

    return {
      executed,
      pending: known.filter((name) => !executed.includes(name)),
    };
  }

  async #executed(db: Kysely<any>): Promise<string[]> {
    const tables = await db.introspection.getTables({
      withInternalKyselyTables: true,
    });
    if (!tables.some((table) => table.name === DEFAULT_MIGRATION_TABLE)) {
      return [];
    }
    const rows = await db
      .selectFrom(DEFAULT_MIGRATION_TABLE)
      .select("name")
      .orderBy("name")
      .execute();

    return rows.map((row: { name: string }) => row.name);
  }
}
