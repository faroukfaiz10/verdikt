import { suite } from "../../kit/cases.js";
import { inDb } from "./db-sandbox.js";
import { migrationListIsOrdered as rule } from "./migration-list-is-ordered.js";

const imports = (...names) =>
  names
    .map(
      ([binding, file]) =>
        `import * as ${binding} from "@repo/db/sqlite/migrations/${file}";`,
    )
    .join("\n");
const listing = (...entries) =>
  [
    `import type { Migrations } from "@repo/db/migrator/database-migrator";`,
    "export const sqliteMigrations: Migrations = {",
    ...entries.map(([key, binding]) => `  "${key}": ${binding},`),
    "};",
  ].join("\n");
const three = imports(
  ["createNote", "0001-create-note"],
  ["addNoteTitle", "0002-add-note-title"],
  ["indexNoteOwner", "0003-index-note-owner"],
);
const file = inDb("sqlite/sqlite.migrations.ts");
const says = {
  name: /is not a migration name/,
  number: (wanted) => new RegExp(`should be numbered \`${wanted}\``),
  file: /maps to the migration imported from `0002-add-note-title`/,
};

suite(rule, {
  accepts: [
    { title: "the empty list", file, source: listing() },
    {
      title: "three migrations in order",
      file,
      source: `${three}\n${listing(
        ["0001-create-note", "createNote"],
        ["0002-add-note-title", "addNoteTitle"],
        ["0003-index-note-owner", "indexNoteOwner"],
      )}`,
    },
    {
      title: "a postgres list in order",
      file: inDb("postgres/postgres.migrations.ts"),
      source: [
        `import * as createNote from "@repo/db/postgres/migrations/0001-create-note";`,
        `export const postgresMigrations: Migrations = { "0001-create-note": createNote };`,
      ].join("\n"),
    },
  ],
  rejects: [
    {
      title: "a key that is not a migration name",
      file,
      source: `${three}\n${listing(["create-note", "createNote"])}`,
      problems: [{ says: says.name, line: 6, column: 3 }],
    },
    {
      title: "a list that does not start at 0001",
      file,
      source: `${three}\n${listing(["0002-add-note-title", "addNoteTitle"])}`,
      problems: [{ says: says.number("0001") }],
    },
    {
      title: "a gap in the numbering",
      file,
      source: `${three}\n${listing(
        ["0001-create-note", "createNote"],
        ["0003-index-note-owner", "indexNoteOwner"],
      )}`,
      problems: [{ says: says.number("0002"), line: 7 }],
    },
    {
      title: "two migrations under one number",
      file,
      source: `${three}\n${listing(
        ["0001-create-note", "createNote"],
        ["0001-add-note-title", "addNoteTitle"],
      )}`,
      problems: [{ says: says.number("0002"), line: 7 }],
    },
    {
      title: "migrations out of order",
      file,
      source: `${three}\n${listing(
        ["0002-add-note-title", "addNoteTitle"],
        ["0001-create-note", "createNote"],
      )}`,
      problems: [{ says: says.number("0001") }, { says: says.number("0003") }],
    },
    {
      title: "a key naming another file than its import",
      file,
      source: `${three}\n${listing(
        ["0001-create-note", "createNote"],
        ["0002-add-title", "addNoteTitle"],
      )}`,
      problems: [{ says: says.file, line: 7 }],
    },
  ],
});
