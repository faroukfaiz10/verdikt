import { suite } from "../../kit/cases.js";
import { createNote, plantDb } from "./db-sandbox.js";
import { migrationIsListed as rule } from "./migration-is-listed.js";

const list = [
  `import type { Migrations } from "@repo/db/migrator/database-migrator";`,
  `import * as createNote from "@repo/db/sqlite/migrations/0001-create-note";`,
  `import * as addNoteTitle from "@repo/db/sqlite/migrations/0002-add-note-title";`,
  "",
  "export const sqliteMigrations: Migrations = {",
  `  "0001-create-note": createNote,`,
  "};",
].join("\n");
const inTree = plantDb({ "sqlite/sqlite.migrations.ts": list });
const inBareTree = plantDb({});

suite(rule, {
  accepts: [
    {
      title: "a migration imported and listed under its name",
      file: inTree("sqlite/migrations/0001-create-note.ts"),
      source: createNote,
    },
    {
      title: "a file that is not a migration",
      file: inTree("sqlite/sqlite.database.ts"),
      source: "export type SqliteDatabase = Record<string, never>;",
    },
  ],
  rejects: [
    {
      title: "a migration the list does not import",
      file: inTree("sqlite/migrations/0003-index-note-owner.ts"),
      source: createNote,
      problems: [
        {
          says: /does not import this migration, so the migrator never runs it\. Add `import \* as <name> from "@repo\/db\/sqlite\/migrations\/0003-index-note-owner"`/,
          line: 1,
          column: 1,
        },
      ],
    },
    {
      title: "a migration imported but not listed",
      file: inTree("sqlite/migrations/0002-add-note-title.ts"),
      source: createNote,
      problems: [
        { says: /has no `"0002-add-note-title": addNoteTitle` entry/ },
      ],
    },
    {
      title: "a migration of the other dialect",
      file: inTree("postgres/migrations/0001-create-note.ts"),
      source: createNote,
      problems: [
        { says: /`src\/postgres\/postgres\.migrations\.ts` does not import/ },
      ],
    },
    {
      title: "a migration with no list beside it",
      file: inBareTree("sqlite/migrations/0001-create-note.ts"),
      source: createNote,
      problems: 1,
    },
  ],
});
