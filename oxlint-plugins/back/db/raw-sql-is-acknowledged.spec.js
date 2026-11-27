import { suite } from "../../kit/cases.js";
import { createNote, inDb, migration, up } from "./db-sandbox.js";
import { rawSqlIsAcknowledged as rule } from "./raw-sql-is-acknowledged.js";

const file = inDb("sqlite/migrations/0002-index-note-body.ts");
const acknowledged = `export const acknowledged = { rawSql: "kysely has no builder for a partial index" };`;
const says = {
  needs:
    /writes SQL by hand.*`export const acknowledged = \{ rawSql: "why this is safe" \}`/,
  stale:
    /`acknowledged\.rawSql` acknowledges something this migration does not do/,
};

const raw = [
  "await sql`create index note_body on note (body) where deleted_at is null`.execute(db);",
  `await sql.raw("create index note_body on note (body)").execute(db);`,
  `await db.schema.alterTable("note").addColumn("state", "text", (column) => column.defaultTo(sql.lit("draft"))).execute();`,
  `await db.schema.createTable("note").addColumn("at", "text", (column) => column.defaultTo(sql\`CURRENT_TIMESTAMP\`)).execute();`,
];

suite(rule, {
  accepts: [
    {
      title: "a migration through the schema builder",
      file,
      source: createNote,
    },
    ...raw.map((line) => ({
      title: `an acknowledged ${line}`,
      file,
      source: migration(acknowledged, up(line)),
    })),
    {
      title: "a local value named sql that is not kysely's",
      file,
      source: [
        `import type { Kysely } from "kysely";`,
        "const sql = { raw: (text: string) => text };",
        up(`sql.raw("x");`),
      ].join("\n"),
    },
    {
      title: "raw SQL outside a migration",
      file: inDb("synced-table/synced-table.ts"),
      source: `import { sql } from "kysely";\nexport const now = sql\`now()\`;`,
    },
  ],
  rejects: [
    ...raw.map((line) => ({
      title: `an unacknowledged ${line}`,
      file,
      source: migration(up(line)),
      problems: [{ says: says.needs, line: 4 }],
    })),
    {
      title: "raw SQL nested in raw SQL is reported once",
      file,
      source: migration(
        up("await sql`insert into note values (${sql.lit(1)})`.execute(db);"),
      ),
      problems: [{ says: says.needs }],
    },
    {
      title: "an aliased sql, a namespace sql and CompiledQuery",
      file,
      source: [
        `import { type Kysely, CompiledQuery, sql as raw } from "kysely";`,
        `import * as kysely from "kysely";`,
        up(
          "await raw`vacuum`.execute(db);",
          "await kysely.sql`vacuum`.execute(db);",
          `await db.executeQuery(CompiledQuery.raw("vacuum"));`,
        ),
      ].join("\n"),
      problems: [
        { says: says.needs, line: 4 },
        { says: says.needs, line: 5 },
        { says: says.needs, line: 6 },
      ],
    },
    {
      title: "an acknowledgement of a migration without raw SQL",
      file,
      source: migration(
        acknowledged,
        up(`await db.schema.dropTable("draft").execute();`),
      ),
      problems: [{ says: says.stale, line: 3 }],
    },
  ],
});
