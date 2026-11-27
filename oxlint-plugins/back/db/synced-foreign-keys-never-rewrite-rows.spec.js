import { suite } from "../../kit/cases.js";
import {
  createSynced,
  inDb,
  plantDb,
  syncedMigration,
  up,
} from "./db-sandbox.js";
import { syncedForeignKeysNeverRewriteRows as rule } from "./synced-foreign-keys-never-rewrite-rows.js";

const file = inDb("postgres/migrations/0001-create-note.ts");
const inTree = plantDb({
  "postgres/migrations/0001-create-note.ts": syncedMigration(
    up(...createSynced("postgres", "note")),
  ),
});
const says = (action, table) =>
  new RegExp(
    `\`${action}\` lets the database rewrite or remove rows of the synced table \`${table}\` behind sync's back`,
  );
const local = (column) =>
  `await db.schema.createTable("draft").addColumn("note_id", "text", (column) => column${column}).execute();`;

suite(rule, {
  accepts: [
    {
      title: "a cascade between local tables",
      file,
      source: syncedMigration(
        up(local(`.references("folder.id").onDelete("cascade")`)),
      ),
    },
    {
      title: "a reference to a synced table left at no action",
      file,
      source: syncedMigration(up(local(`.references("note.id")`))),
    },
    {
      title: "a restrict on a synced table's reference",
      file: inTree("postgres/migrations/0002-create-draft.ts"),
      source: syncedMigration(
        up(local(`.references("note.id").onDelete("restrict")`)),
      ),
    },
  ],
  rejects: [
    {
      title:
        "a cascade from a local table to a synced one an earlier migration made",
      file: inTree("postgres/migrations/0002-create-draft.ts"),
      source: syncedMigration(
        up(local(`.references("note.id").onDelete("cascade")`)),
      ),
      problems: [{ says: says(`onDelete\\("cascade"\\)`, "note"), line: 5 }],
    },
    {
      title: "a set null inside a synced table",
      file,
      source: syncedMigration(
        up(
          ...createSynced(
            "postgres",
            "comment",
            `.addColumn("folder_id", "text", (column) => column.references("folder.id").onDelete("set null"))`,
          ),
        ),
      ),
      problems: [{ says: says(`onDelete\\("set null"\\)`, "comment") }],
    },
    {
      title:
        "an update cascade to a synced table through a schema-qualified reference",
      file: inTree("postgres/migrations/0002-create-draft.ts"),
      source: syncedMigration(
        up(local(`.references("public.note.id").onUpdate("CASCADE")`)),
      ),
      problems: [{ says: says(`onUpdate\\("cascade"\\)`, "note") }],
    },
    {
      title: "a cascading constraint built in createTable",
      file: inTree("postgres/migrations/0002-create-draft.ts"),
      source: syncedMigration(
        up(
          `await db.schema.createTable("draft").addColumn("note_id", "text").addForeignKeyConstraint("draft_note_fk", ["note_id"], "note", ["id"], (key) => key.onDelete("cascade")).execute();`,
        ),
      ),
      problems: [{ says: says(`onDelete\\("cascade"\\)`, "note") }],
    },
    {
      title: "a cascading constraint added by alterTable",
      file: inTree("postgres/migrations/0002-link-draft.ts"),
      source: syncedMigration(
        up(
          `await db.schema.alterTable("draft").addForeignKeyConstraint("draft_note_fk", ["note_id"], "note", ["id"]).onDelete("set default").execute();`,
        ),
      ),
      problems: [{ says: says(`onDelete\\("set default"\\)`, "note") }],
    },
  ],
});
