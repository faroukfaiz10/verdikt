import { suite } from "../../kit/cases.js";
import { inDb } from "./db-sandbox.js";
import { migrationListOnlyLists as rule } from "./migration-list-only-lists.js";

const list = (...lines) => lines.join("\n");
const typeImport = `import type { Migrations } from "@repo/db/migrator/database-migrator";`;
const createNote = `import * as createNote from "@repo/db/sqlite/migrations/0001-create-note";`;
const says = {
  statement:
    /only imports migrations and declares `export const sqliteMigrations: Migrations/,
  missing: /declares no `export const sqliteMigrations: Migrations/,
  foreign:
    /imports only its own migrations from `@repo\/db\/sqlite\/migrations\/`/,
  whole: /Import a migration whole/,
  type: /imports only `type Migrations`/,
  entry: /Each entry of `sqliteMigrations` is `"NNNN-name": binding`/,
};

suite(rule, {
  accepts: [
    {
      title: "the empty list",
      file: inDb("sqlite/sqlite.migrations.ts"),
      source: list(
        typeImport,
        "",
        "export const sqliteMigrations: Migrations = {};",
      ),
    },
    {
      title: "a list of one migration",
      file: inDb("sqlite/sqlite.migrations.ts"),
      source: list(
        typeImport,
        createNote,
        "",
        `export const sqliteMigrations: Migrations = { "0001-create-note": createNote };`,
      ),
    },
    {
      title: "the type imported with an inline type specifier",
      file: inDb("postgres/postgres.migrations.ts"),
      source: list(
        `import { type Migrations } from "@repo/db/migrator/database-migrator";`,
        "export const postgresMigrations: Migrations = {};",
      ),
    },
    {
      title: "a migration file is not a list",
      file: inDb("sqlite/migrations/0001-create-note.ts"),
      source: "export const anything = 1;",
    },
  ],
  rejects: [
    {
      title: "a list that declares a helper",
      file: inDb("sqlite/sqlite.migrations.ts"),
      source: list(
        typeImport,
        "const names = [];",
        "export const sqliteMigrations: Migrations = {};",
      ),
      problems: [{ says: says.statement, line: 2, column: 1 }],
    },
    {
      title: "a list without its export",
      file: inDb("sqlite/sqlite.migrations.ts"),
      source: list(typeImport, "export const migrations: Migrations = {};"),
      problems: [{ says: says.missing }, { says: says.statement }],
    },
    {
      title: "a list exported without its type",
      file: inDb("sqlite/sqlite.migrations.ts"),
      source: "export const sqliteMigrations = {};",
      problems: [{ says: says.statement }, { says: says.missing }],
    },
    {
      title: "a list beside the list of the other dialect",
      file: inDb("sqlite/sqlite.migrations.ts"),
      source: list(
        typeImport,
        "export const sqliteMigrations: Migrations = {};",
        "export const postgresMigrations: Migrations = {};",
      ),
      problems: [{ says: says.statement, line: 3 }],
    },
    {
      title: "a list importing a migration of the other dialect",
      file: inDb("sqlite/sqlite.migrations.ts"),
      source: list(
        typeImport,
        `import * as createNote from "@repo/db/postgres/migrations/0001-create-note";`,
        `export const sqliteMigrations: Migrations = { "0001-create-note": createNote };`,
      ),
      problems: [{ says: says.foreign }, { says: says.entry }],
    },
    {
      title: "a list importing core",
      file: inDb("postgres/postgres.migrations.ts"),
      source: list(
        `import { VISIBILITY } from "@repo/core/modules/system/system.service";`,
        `import type { Migrations } from "@repo/db/migrator/database-migrator";`,
        "export const postgresMigrations: Migrations = {};",
      ),
      problems: [
        {
          says: /imports only its own migrations from `@repo\/db\/postgres\/migrations\/`/,
        },
      ],
    },
    {
      title: "a list picking up from a migration",
      file: inDb("sqlite/sqlite.migrations.ts"),
      source: list(
        typeImport,
        `import { up } from "@repo/db/sqlite/migrations/0001-create-note";`,
        `export const sqliteMigrations: Migrations = { "0001-create-note": { up } };`,
      ),
      problems: [{ says: says.whole }, { says: says.entry }],
    },
    {
      title: "a list importing the migrator itself",
      file: inDb("sqlite/sqlite.migrations.ts"),
      source: list(
        `import { DatabaseMigrator, type Migrations } from "@repo/db/migrator/database-migrator";`,
        "export const sqliteMigrations: Migrations = {};",
      ),
      problems: [{ says: says.type }],
    },
    {
      title: "entries that are not imported migration namespaces",
      file: inDb("sqlite/sqlite.migrations.ts"),
      source: list(
        typeImport,
        createNote,
        "const extra = { up: async () => {} };",
        "export const sqliteMigrations: Migrations = {",
        `  "0001-create-note": createNote,`,
        `  "0002-extra": extra,`,
        "  ...createNote,",
        "  [createNote]: createNote,",
        "  createNote,",
        "};",
      ),
      problems: [
        { says: says.statement, line: 3 },
        { says: says.entry, line: 6 },
        { says: says.entry, line: 7 },
        { says: says.entry, line: 8 },
        { says: says.entry, line: 9 },
      ],
    },
  ],
});
