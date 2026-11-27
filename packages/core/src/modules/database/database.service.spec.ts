import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { Test } from "@nestjs/testing";
import { DatabaseDiskFullException } from "@repo/core/libs/exceptions/exception";
import { CoreConfigModule } from "@repo/core/modules/config/config.module";
import type { DatabaseDialectPort } from "@repo/core/modules/database/adapters/database-dialect/database-dialect.port";
import { InMemoryDatabaseDialectAdapter } from "@repo/core/modules/database/adapters/database-dialect/in-memory-database-dialect.adapter";
import { PostgresDatabaseDialectAdapter } from "@repo/core/modules/database/adapters/database-dialect/postgres-database-dialect.adapter";
import { SqliteDatabaseDialectAdapter } from "@repo/core/modules/database/adapters/database-dialect/sqlite-database-dialect.adapter";
import {
  CoreDatabaseModule,
  type MigrationMoment,
} from "@repo/core/modules/database/database.module";
import { DatabaseService } from "@repo/core/modules/database/database.service";
import { CoreLoggingModule } from "@repo/core/modules/logging/logging.module";
import { createCoreTestingModule } from "@repo/core/test-utils/core-testing";
import { FakeLoggerAdapter } from "@repo/core/test-utils/fake-adapters";
import {
  type NoteDatabase,
  noteMigration,
} from "@repo/core/test-utils/note/note.table";
import { startPostgres } from "@repo/core/test-utils/postgres.container";
import {
  DatabaseFromNewerVersionError,
  DatabaseMigrator,
  type Migrations,
} from "@repo/db/migrator/database-migrator";
import { POSTGRES_COLUMNS } from "@repo/db/postgres/postgres.database";
import { postgresMigrations } from "@repo/db/postgres/postgres.migrations";
import { VISIBILITY } from "@repo/db/synced-table/synced-table";
import type { StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import { Kysely, sql } from "kysely";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";

const NOTE = {
  id: "n1",
  org_id: "o1",
  owner: "u1",
  body: "hi",
  labels: { colour: "amber", tags: [] },
};

const tagMigration = {
  up: async (db: Kysely<unknown>) => {
    await db.schema
      .createTable("tag")
      .addColumn("id", "text", (column) => column.primaryKey())
      .execute();
  },
};

const fillingMigration = {
  up: async (db: Kysely<unknown>) => {
    const {
      rows: [count],
    } = await sql<{ page_count: number }>`pragma page_count`.execute(db);
    await sql
      .raw(`pragma max_page_count = ${String(count?.page_count ?? 0)}`)
      .execute(db);
    await db.schema
      .createTable("tag")
      .addColumn("id", "text", (column) => column.primaryKey())
      .execute();
  },
};

const nothing = {
  up: async () => undefined,
};

async function openDatabase(options: {
  dialect: DatabaseDialectPort;
  migrations: Migrations;
  migrate: MigrationMoment;
}) {
  const logger = new FakeLoggerAdapter();
  const module = await Test.createTestingModule({
    imports: [
      CoreConfigModule.forRoot({
        configOptions: {
          ignoreEnvFile: true,
          skipProcessEnv: true,
          load: [() => ({})],
        },
      }),
      CoreLoggingModule.forRoot({ service: "test", useFactory: () => logger }),
      CoreDatabaseModule.forRoot({
        useFactory: () => options.dialect,
        migrations: options.migrations,
        migrate: options.migrate,
      }),
    ],
  }).compile();
  return { module, logger, database: module.get(DatabaseService) };
}

describe("DatabaseService", () => {
  describe("when it migrates on demand", () => {
    it("opens without a single query, so it starts while the database is out of reach", async () => {
      const { module, database } = await openDatabase({
        dialect: new PostgresDatabaseDialectAdapter({
          connectionString: "postgres://nobody@127.0.0.1:1/unreachable",
        }),
        migrations: { "0001-note": noteMigration("postgres") },
        migrate: "on-demand",
      });

      expect(database.isMigrated()).toBe(false);
      await expect(database.migrate()).rejects.toThrow(/ECONNREFUSED|connect/);
      expect(database.isMigrated()).toBe(false);
      await module.close();
    });

    it("migrates once for callers that ask at the same time", async () => {
      const { module, database, logger } = await openDatabase({
        dialect: new InMemoryDatabaseDialectAdapter(),
        migrations: { "0001-note": noteMigration("sqlite") },
        migrate: "on-demand",
      });

      const first = database.migrate();
      const second = database.migrate();

      expect(second).toBe(first);
      await expect(first).resolves.toEqual(["0001-note"]);
      expect(database.isMigrated()).toBe(true);
      expect(logger.messages("info")).toEqual(["database migrated"]);
      await database
        .forTables<NoteDatabase>()
        .insertInto("note")
        .values(NOTE)
        .execute();
      await module.close();
    });

    it("tells which migrations wait without applying them", async () => {
      const { module, database } = await openDatabase({
        dialect: new InMemoryDatabaseDialectAdapter(),
        migrations: { "0001-note": noteMigration("sqlite") },
        migrate: "on-demand",
      });

      await expect(database.pendingMigrations()).resolves.toEqual([
        "0001-note",
      ]);
      await expect(database.pendingMigrations()).resolves.toEqual([
        "0001-note",
      ]);
      await database.migrate();
      await expect(database.pendingMigrations()).resolves.toEqual([]);
      await module.close();
    });

    it("stays unmigrated after a migration that fails", async () => {
      const { module, database } = await openDatabase({
        dialect: new InMemoryDatabaseDialectAdapter(),
        migrations: {
          "0001-broken": {
            up: async (db) => {
              await db.schema.dropTable("missing").execute();
            },
          },
        },
        migrate: "on-demand",
      });

      await expect(database.migrate()).rejects.toThrow(/0001-broken/);
      expect(database.isMigrated()).toBe(false);
      await module.close();
    });
  });

  describe("when it migrates on connect", () => {
    it("is migrated as soon as it is handed out, and tells what the connection applied", async () => {
      const { module, database } = await openDatabase({
        dialect: new InMemoryDatabaseDialectAdapter(),
        migrations: { "0001-note": noteMigration("sqlite") },
        migrate: "on-connect",
      });

      expect(database.isMigrated()).toBe(true);
      await expect(database.migrate()).resolves.toEqual(["0001-note"]);
      await module.close();
    });
  });

  describe("on SQLite", () => {
    it("migrates before anything can read the database", async () => {
      const { module, logger } = await createCoreTestingModule({
        dialect: new InMemoryDatabaseDialectAdapter(),
        migrations: { "0001-note": noteMigration("sqlite") },
      });
      const database = module.get(DatabaseService).forTables<NoteDatabase>();

      await database.insertInto("note").values(NOTE).execute();

      expect(logger.entries).toContainEqual(
        expect.objectContaining({
          message: "database migrated",
          fields: { kind: "sqlite", applied: ["0001-note"] },
        }),
      );
      await module.close();
    });

    it("refuses to start on a migration that fails", async () => {
      await expect(
        createCoreTestingModule({
          dialect: new InMemoryDatabaseDialectAdapter(),
          migrations: {
            "0001-broken": {
              up: async (db) => {
                await db.schema.dropTable("missing").execute();
              },
            },
          },
        }),
      ).rejects.toThrow(/0001-broken/);
    });

    describe("in a file", () => {
      let directory: string;
      let filename: string;

      beforeEach(() => {
        directory = mkdtempSync(join(tmpdir(), "verdikt-database-"));
        filename = join(directory, "app.db");
      });

      afterEach(() => {
        rmSync(directory, { recursive: true, force: true });
      });

      async function boot(migrations: Migrations, freeBytes?: number) {
        const booted = await createCoreTestingModule({
          dialect: new SqliteDatabaseDialectAdapter({
            filename,
            ...(freeBytes === undefined
              ? {}
              : { freeBytes: () => Promise.resolve(freeBytes) }),
          }),
          migrations,
        });
        await booted.module.close();
        return booted.logger;
      }

      function backups(): string[] {
        return readdirSync(directory).filter((name) => name.endsWith(".bak"));
      }

      it("backs up an existing file before it applies pending migrations", async () => {
        await boot({ "0001-note": noteMigration("sqlite") });
        expect(backups()).toEqual([]);

        const logger = await boot({
          "0001-note": noteMigration("sqlite"),
          "0002-tag": tagMigration,
        });

        expect(backups()).toEqual([
          expect.stringMatching(/^app\.db\..*\.0001-note\.bak$/),
        ]);
        expect(logger.messages("info")).toContain("database backed up");
      });

      it("refuses to migrate a file the disk has no room to migrate twice over, and changes nothing", async () => {
        await boot({ "0001-note": noteMigration("sqlite") });

        const error = await boot(
          { "0001-note": noteMigration("sqlite"), "0002-tag": tagMigration },
          1,
        ).catch((caught: unknown) => caught);

        expect(error).toBeInstanceOf(DatabaseDiskFullException);
        expect(backups()).toEqual([]);
        const raw = new Kysely<unknown>({
          dialect: new SqliteDatabaseDialectAdapter({
            filename,
          }).createDialect(new FakeLoggerAdapter()),
        });
        await expect(
          new DatabaseMigrator(raw, {
            "0001-note": noteMigration("sqlite"),
            "0002-tag": tagMigration,
          }).pending(),
        ).resolves.toEqual(["0002-tag"]);
        await raw.destroy();
      });

      it("reports a disk that fills up during a migration as a full disk, and changes nothing", async () => {
        await boot({ "0001-note": noteMigration("sqlite") });

        const error = await boot({
          "0001-note": noteMigration("sqlite"),
          "0002-tag": fillingMigration,
        }).catch((caught: unknown) => caught);

        expect(error).toBeInstanceOf(DatabaseDiskFullException);
        expect(error).toMatchObject({
          cause: expect.objectContaining({ code: "SQLITE_FULL" }),
        });
        const raw = new Kysely<unknown>({
          dialect: new SqliteDatabaseDialectAdapter({
            filename,
          }).createDialect(new FakeLoggerAdapter()),
        });
        await expect(
          new DatabaseMigrator(raw, {
            "0001-note": noteMigration("sqlite"),
            "0002-tag": tagMigration,
          }).pending(),
        ).resolves.toEqual(["0002-tag"]);
        await raw.destroy();
      });

      it("opens a file with no pending migration whatever room the disk has", async () => {
        const migrations = { "0001-note": noteMigration("sqlite") };
        await boot(migrations);

        await expect(boot(migrations, 0)).resolves.toBeDefined();
      });

      it("backs up nothing when no migration is pending", async () => {
        const migrations = { "0001-note": noteMigration("sqlite") };
        await boot(migrations);

        await boot(migrations);

        expect(backups()).toEqual([]);
      });

      it("refuses a file a newer version wrote and leaves it untouched", async () => {
        await boot({
          "0001-note": noteMigration("sqlite"),
          "0002-tag": tagMigration,
        });

        const error = await boot({
          "0001-note": noteMigration("sqlite"),
          "0003-other": nothing,
        }).catch((caught: unknown) => caught);

        expect(error).toBeInstanceOf(DatabaseFromNewerVersionError);
        expect(error).toMatchObject({ unknownMigrations: ["0002-tag"] });
        expect(backups()).toEqual([]);
      });
    });

    it("closes its connections on shutdown", async () => {
      const { module, logger } = await createCoreTestingModule({
        dialect: new InMemoryDatabaseDialectAdapter(),
      });
      module.enableShutdownHooks();

      await module.close();

      expect(logger.messages("info")).toContain("database connections closed");
    });
  });

  describe("on Postgres", () => {
    let container: StartedPostgreSqlContainer;

    beforeAll(async () => {
      container = await startPostgres();
    });

    afterAll(async () => {
      await container?.stop();
    });

    it("creates the server schema and keeps synced rows to known visibilities", async () => {
      const { module } = await createCoreTestingModule({
        dialect: new PostgresDatabaseDialectAdapter({
          connectionString: container.getConnectionUri(),
        }),
        migrations: {
          ...postgresMigrations,
          "9999-note": noteMigration("postgres"),
        },
      });
      const database = module.get(DatabaseService).forTables<NoteDatabase>();

      const tables = await database.introspection.getTables();
      expect(tables.map((table) => table.name).toSorted()).toEqual(
        [...Object.keys(POSTGRES_COLUMNS), "note"].toSorted(),
      );

      await database.insertInto("note").values(NOTE).execute();
      await expect(
        database
          .selectFrom("note")
          .select(["visibility", "deleted_at"])
          .executeTakeFirst(),
      ).resolves.toEqual({
        visibility: VISIBILITY.ORGANIZATION,
        deleted_at: null,
      });
      await expect(
        sql`insert into note (id, org_id, owner, body, labels, visibility) values ('n2', 'o1', 'u1', 'hi', '{}', 'public')`.execute(
          database,
        ),
      ).rejects.toThrow(/check constraint/);

      await module.close();
    });

    it("refuses a database a newer version wrote", async () => {
      const admin = await createCoreTestingModule({
        dialect: new PostgresDatabaseDialectAdapter({
          connectionString: container.getConnectionUri(),
        }),
      });
      await sql`create database newer_version`.execute(
        admin.module.get(DatabaseService).forTables(),
      );
      await admin.module.close();
      const connectionString = new URL(container.getConnectionUri());
      connectionString.pathname = "/newer_version";
      const dialect = () =>
        new PostgresDatabaseDialectAdapter({
          connectionString: connectionString.toString(),
        });
      const { module } = await createCoreTestingModule({
        dialect: dialect(),
        migrations: { "9998-newer": nothing },
      });
      await module.close();

      await expect(
        createCoreTestingModule({
          dialect: dialect(),
          migrations: { "9999-other": nothing },
        }),
      ).rejects.toThrow(DatabaseFromNewerVersionError);
    });

    it("gives up on a migration that waits for a lock instead of queueing every query behind it", async () => {
      const admin = await createCoreTestingModule({
        dialect: new PostgresDatabaseDialectAdapter({
          connectionString: container.getConnectionUri(),
        }),
      });
      await sql`create database lock_timeout`.execute(
        admin.module.get(DatabaseService).forTables(),
      );
      await admin.module.close();
      const connectionString = new URL(container.getConnectionUri());
      connectionString.pathname = "/lock_timeout";
      const open = () =>
        new Kysely<{ note: { id: string } }>({
          dialect: new PostgresDatabaseDialectAdapter({
            connectionString: connectionString.toString(),
            maxConnections: 1,
          }).createDialect(new FakeLoggerAdapter()),
        });
      const reader = open();
      const migrating = open();
      const noteOnly = { "0001-note": noteMigration("postgres") };
      await new DatabaseMigrator(migrating, noteOnly).migrateToLatest();
      const addTitle = {
        ...noteOnly,
        "0002-title": {
          up: async (db: Kysely<unknown>) => {
            await db.schema
              .alterTable("note")
              .addColumn("title", "text")
              .execute();
          },
        },
      };

      await reader.transaction().execute(async (trx) => {
        await trx.selectFrom("note").selectAll().execute();
        await expect(
          new DatabaseMigrator(migrating, addTitle, {
            postgresLockTimeout: "100ms",
          }).migrateToLatest(),
        ).rejects.toThrow(/0002-title failed: .*lock timeout/);
      });
      await expect(
        sql<{ lock_timeout: string }>`show lock_timeout`.execute(migrating),
      ).resolves.toMatchObject({ rows: [{ lock_timeout: "0" }] });
      await expect(
        new DatabaseMigrator(migrating, addTitle).migrateToLatest(),
      ).resolves.toEqual(["0002-title"]);

      await reader.destroy();
      await migrating.destroy();
    });
  });
});
