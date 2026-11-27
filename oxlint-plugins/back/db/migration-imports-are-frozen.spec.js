import { suite } from "../../kit/cases.js";
import { inDb, up } from "./db-sandbox.js";
import { migrationImportsAreFrozen as rule } from "./migration-imports-are-frozen.js";

const file = inDb("postgres/migrations/0002-add-note-title.ts");
const withImport = (line) =>
  `${line}\n${up('await db.schema.dropTable("draft").execute();')}`;
const says = {
  frozen: /A migration is frozen in time/,
  core: /is domain code that keeps changing/,
  types: /describes today's tables/,
  sibling: /is another file of the package/,
  dynamic: /imports nothing dynamically/,
};

suite(rule, {
  accepts: [
    ...[
      `import { type Kysely, sql } from "kysely";`,
      `import type { Kysely } from "kysely";`,
      `import { Migrator } from "kysely/migration";`,
      `import { SyncedTableColumns } from "@repo/db/synced-table/synced-table";`,
    ].map((line) => ({
      title: `the import ${line}`,
      file,
      source: withImport(line),
    })),
    {
      title: "the list file is not a migration",
      file: inDb("postgres/postgres.migrations.ts"),
      source: `import * as createNote from "@repo/db/postgres/migrations/0001-create-note";`,
    },
  ],
  rejects: [
    {
      title: "an import of core",
      file,
      source: withImport(
        `import { VISIBILITY } from "@repo/core/modules/system/system.service";`,
      ),
      problems: [{ says: says.core, line: 1, column: 1 }],
    },
    {
      title: "an import of the table types",
      file,
      source: withImport(
        `import type { PostgresDatabase } from "@repo/db/postgres/postgres.database";`,
      ),
      problems: [{ says: says.types }],
    },
    {
      title: "an import of another migration",
      file,
      source: withImport(
        `import { up as createNote } from "@repo/db/postgres/migrations/0001-create-note";`,
      ),
      problems: [{ says: says.sibling }],
    },
    {
      title: "a relative import",
      file,
      source: withImport(`import { columns } from "./0001-create-note";`),
      problems: [{ says: says.sibling }],
    },
    {
      title: "an import of the migrator",
      file,
      source: withImport(
        `import type { Migrations } from "@repo/db/migrator/database-migrator";`,
      ),
      problems: [{ says: says.frozen }],
    },
    {
      title: "a third-party import",
      file,
      source: withImport(`import { randomUUID } from "node:crypto";`),
      problems: [{ says: /`node:crypto` is not one of them/ }],
    },
    {
      title: "a lookalike of kysely",
      file,
      source: withImport(`import { sql } from "kysely-extra";`),
      problems: [{ says: says.frozen }],
    },
    {
      title: "a re-export and a dynamic import",
      file,
      source: [
        `export { VISIBILITY } from "@repo/core/modules/system/system.service";`,
        `export * from "@repo/db/postgres/postgres.database";`,
        "export async function up(): Promise<void> {",
        `  await import("@repo/core/modules/system/system.service");`,
        "  await import(name);",
        "}",
      ].join("\n"),
      problems: [
        { says: says.core, line: 1 },
        { says: says.types, line: 2 },
        { says: says.core, line: 4 },
        { says: says.dynamic, line: 5 },
      ],
    },
  ],
});
