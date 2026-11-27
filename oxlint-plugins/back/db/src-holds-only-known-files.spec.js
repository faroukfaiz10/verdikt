import { suite } from "../../kit/cases.js";
import { inDb } from "./db-sandbox.js";
import { srcHoldsOnlyKnownFiles as rule } from "./src-holds-only-known-files.js";

const source = "export const dbLabel = 1;";
const says = {
  root: /sits at the root of `packages\/db\/src`/,
  fixed: /is not a file `(migrator|synced-table|table-columns)\/` holds/,
  synced: /is not a file `synced\/` holds/,
  table: /is not named `kebab-name\.table\.ts`/,
  folder: /a folder `packages\/db\/src` does not have/,
  dialect: /is not a file `(sqlite|postgres)\/` holds/,
  migration: /is not named `NNNN-kebab-name\.ts`/,
  subfolder: /sits in a subfolder/,
};

suite(rule, {
  accepts: [
    ...[
      "migrator/database-migrator.ts",
      "migrator/database-migrator.spec.ts",
      "synced-table/synced-table.ts",
      "synced-table/synced-table.spec.ts",
      "sqlite/sqlite.migrations.ts",
      "sqlite/sqlite.database.ts",
      "sqlite/sqlite.migrations.spec.ts",
      "sqlite/migrations/0001-create-note.ts",
      "sqlite/migrations/0042-add-note-title2.ts",
      "postgres/postgres.migrations.ts",
      "postgres/postgres.database.ts",
      "postgres/migrations/0001-create-note.ts",
      "table-columns/table-columns.ts",
      "table-columns/table-columns.spec.ts",
      "synced/synced.database.ts",
      "synced/synced.database.spec.ts",
      "synced/tables/task-session.table.ts",
      "sqlite/tables/draft.table.ts",
      "postgres/tables/sync-journal.table.ts",
    ].map((path) => ({
      title: `the db file ${path}`,
      file: inDb(path),
      source,
    })),
    {
      title: "a file of another package",
      file: "/work/verdikt/packages/host/src/helpers.ts",
      source,
    },
    {
      title: "a file of the db package outside src",
      file: "/work/verdikt/packages/db/vitest.config.ts",
      source,
    },
  ],
  rejects: [
    {
      title: "a file at the root of src",
      file: inDb("index.ts"),
      source,
      problems: [{ says: says.root, line: 1, column: 1 }],
    },
    ...[
      "migrator/migration-helpers.ts",
      "synced-table/visibility.ts",
      "table-columns/plugin.ts",
      "migrator/nested/database-migrator.ts",
    ].map((path) => ({
      title: `the unknown module file ${path}`,
      file: inDb(path),
      source,
      problems: [{ says: says.fixed }],
    })),
    {
      title: "a file in an unknown folder",
      file: inDb("mysql/mysql.migrations.ts"),
      source,
      problems: [{ says: says.folder }],
    },
    ...[
      "sqlite/postgres.migrations.ts",
      "sqlite/helpers.ts",
      "postgres/sqlite.database.ts",
    ].map((path) => ({
      title: `the unknown dialect file ${path}`,
      file: inDb(path),
      source,
      problems: [{ says: says.dialect }],
    })),
    ...[
      "sqlite/migrations/001-create-note.ts",
      "sqlite/migrations/0001_create_note.ts",
      "sqlite/migrations/0001-CreateNote.ts",
      "sqlite/migrations/0001.ts",
      "sqlite/migrations/create-note.ts",
      "postgres/migrations/0001-create-note.spec.ts",
      "postgres/migrations/0001-create-note.js",
    ].map((path) => ({
      title: `the misnamed migration ${path}`,
      file: inDb(path),
      source,
      problems: [{ says: says.migration }],
    })),
    ...["synced/synced.migrations.ts", "synced/helpers.ts"].map((path) => ({
      title: `the unknown synced file ${path}`,
      file: inDb(path),
      source,
      problems: [{ says: says.synced }],
    })),
    ...[
      "synced/tables/TaskSession.table.ts",
      "synced/tables/task.ts",
      "sqlite/tables/draft.table.spec.ts",
      "postgres/tables/sync_journal.table.ts",
    ].map((path) => ({
      title: `the misnamed table file ${path}`,
      file: inDb(path),
      source,
      problems: [{ says: says.table }],
    })),
    {
      title: "a file in a subfolder of tables",
      file: inDb("synced/tables/task/task.table.ts"),
      source,
      problems: [{ says: says.subfolder }],
    },
    {
      title: "a file in a subfolder of migrations",
      file: inDb("sqlite/migrations/notes/0001-create-note.ts"),
      source,
      problems: [{ says: says.subfolder }],
    },
    {
      title: "a file in an unknown dialect subfolder",
      file: inDb("sqlite/seeds/0001-seed-note.ts"),
      source,
      problems: [{ says: says.subfolder }],
    },
  ],
});
