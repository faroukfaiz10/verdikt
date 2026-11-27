import { suite } from "../../kit/cases.js";
import { inDb, migration, up } from "./db-sandbox.js";
import { sqliteNoForeignKeysPragma as rule } from "./sqlite-no-foreign-keys-pragma.js";

const file = inDb("sqlite/migrations/0004-rebuild-note.ts");
const says = /never sets `PRAGMA foreign_keys`/;

suite(rule, {
  accepts: [
    {
      title: "another pragma",
      file,
      source: migration(
        up(
          "await sql`PRAGMA defer_foreign_keys = ON`.execute(db);",
          "await sql`pragma journal_mode = wal`.execute(db);",
        ),
      ),
    },
    {
      title: "a pragma in a Postgres migration is left to other rules",
      file: inDb("postgres/migrations/0004-rebuild-note.ts"),
      source: migration(
        up("await sql`PRAGMA foreign_keys = OFF`.execute(db);"),
      ),
    },
    {
      title: "the runner may set it",
      file: inDb("migrator/database-migrator.ts"),
      source: `export const pragma = "PRAGMA foreign_keys = ON";`,
    },
    {
      title: "a word that only contains foreign_keys",
      file,
      source: migration(
        up(`await db.schema.createTable("foreign_keys_log").execute();`),
      ),
    },
  ],
  rejects: [
    "await sql`PRAGMA foreign_keys = OFF`.execute(db);",
    "await sql`pragma foreign_keys=on`.execute(db);",
    "await sql`  Pragma   main.foreign_keys = 0`.execute(db);",
    `await sql.raw("PRAGMA foreign_keys = OFF").execute(db);`,
    `await sql.raw('pragma "foreign_keys" = 1').execute(db);`,
    "await sql`PRAGMA foreign_keys = ${sql.lit(0)}`.execute(db);",
  ].map((line) => ({
    title: `the statement ${line}`,
    file,
    source: migration(up(line)),
    problems: [{ says, line: 4 }],
  })),
});
