import { suite } from "../../kit/cases.js";
import {
  createNote,
  createSynced,
  inDb,
  syncedMigration,
  up,
} from "./db-sandbox.js";
import { syncedTableHasSyncIndex as rule } from "./synced-table-has-sync-index.js";

const file = inDb("sqlite/migrations/0001-create-note.ts");
const create = (table) =>
  `await new SyncedTableColumns("sqlite").addTo(db.schema.createTable("${table}")).execute();`;
const says = {
  missing:
    /The synced table `note` has no sync index.*createSyncIndex\(db\.schema, "note"\)/,
  hidden:
    /`addTo\(\)` receives something other than `db\.schema\.createTable\("name"\)`/,
};

suite(rule, {
  accepts: [
    { title: "a local table", file, source: createNote },
    {
      title: "a synced table and its sync index",
      file,
      source: syncedMigration(up(...createSynced("sqlite", "note"))),
    },
    {
      title: "a synced table without index outside a migration",
      file: inDb("synced-table/synced-table.spec.ts"),
      source: create("note"),
    },
  ],
  rejects: [
    {
      title: "a synced table without its sync index",
      file,
      source: syncedMigration(up(create("note"))),
      problems: [{ says: says.missing, line: 5 }],
    },
    {
      title: "a sync index made for another table",
      file,
      source: syncedMigration(
        up(
          create("note"),
          `await new SyncedTableColumns("sqlite").createSyncIndex(db.schema, "comment").execute();`,
        ),
      ),
      problems: [{ says: says.missing }],
    },
    {
      title: "a table builder held in a variable",
      file,
      source: syncedMigration(
        up(
          `const table = db.schema.createTable("note");`,
          `await new SyncedTableColumns("sqlite").addTo(table).execute();`,
        ),
      ),
      problems: [{ says: says.hidden, line: 6 }],
    },
  ],
});
