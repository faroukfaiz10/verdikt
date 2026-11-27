import { suite } from "../../kit/cases.js";
import {
  createNote,
  createSynced,
  inDb,
  plantDb,
  syncedMigration,
  up,
} from "./db-sandbox.js";
import { idsAreMintedByTheApp as rule } from "./ids-are-minted-by-the-app.js";

const file = inDb("postgres/migrations/0001-create-note.ts");
const says = {
  numbered: /lets the database number rows.*UUIDv7/,
  key: /gives the synced table `note` (another|a second) key/,
};
const inTree = plantDb({
  "postgres/migrations/0001-create-note.ts": syncedMigration(
    up(...createSynced("postgres", "note")),
  ),
});

const numbering = [
  `.addColumn("id", "integer", (column) => column.primaryKey().autoIncrement())`,
  `.addColumn("id", "integer", (column) => column.primaryKey().generatedAlwaysAsIdentity())`,
  `.addColumn("id", "integer", (column) => column.primaryKey().generatedByDefaultAsIdentity())`,
  `.addColumn("id", "serial", (column) => column.primaryKey())`,
  `.addColumn("id", "bigserial", (column) => column.primaryKey())`,
  `.addColumn("rank", "smallserial")`,
];

suite(rule, {
  accepts: [
    { title: "a local table with a text key", file, source: createNote },
    {
      title: "a synced table keyed by the helper",
      file,
      source: syncedMigration(
        up(
          ...createSynced(
            "postgres",
            "note",
            `.addColumn("body", "text", (column) => column.notNull())`,
          ),
        ),
      ),
    },
    {
      title: "a local table with a composite key",
      file,
      source: syncedMigration(
        up(
          `await db.schema.createTable("note_tag").addColumn("note_id", "text").addColumn("tag", "text").addPrimaryKeyConstraint("note_tag_pk", ["note_id", "tag"]).execute();`,
        ),
      ),
    },
    {
      title: "a serial column outside a migration",
      file: inDb("migrator/database-migrator.spec.ts"),
      source: `await db.schema.createTable("x").addColumn("id", "serial").execute();`,
    },
  ],
  rejects: [
    ...numbering.map((column) => ({
      title: `a local table with ${column}`,
      file,
      source: syncedMigration(
        up(`await db.schema.createTable("counter")${column}.execute();`),
      ),
      problems: [{ says: says.numbered, line: 5 }],
    })),
    {
      title: "a column changed to serial",
      file,
      source: syncedMigration(
        up(
          `await db.schema.alterTable("counter").alterColumn("rank", (column) => column.setDataType("serial")).execute();`,
        ),
      ),
      problems: [{ says: says.numbered }],
    },
    {
      title: "a composite key on a synced table",
      file,
      source: syncedMigration(
        up(
          ...createSynced(
            "postgres",
            "note",
            `.addPrimaryKeyConstraint("note_pk", ["org_id", "id"])`,
          ),
        ),
      ),
      problems: [{ says: says.key, line: 5 }],
    },
    {
      title: "a second key on a synced table",
      file,
      source: syncedMigration(
        up(
          ...createSynced(
            "postgres",
            "note",
            `.addColumn("slug", "text", (column) => column.primaryKey())`,
          ),
        ),
      ),
      problems: [{ says: says.key }],
    },
    {
      title: "a key added before the helper's columns",
      file,
      source: syncedMigration(
        up(
          `await new SyncedTableColumns("postgres").addTo(db.schema.createTable("note").addColumn("slug", "text", (column) => column.primaryKey())).execute();`,
        ),
      ),
      problems: [{ says: says.key }],
    },
    {
      title: "a key added later to a table an earlier migration synced",
      file: inTree("postgres/migrations/0002-key-note.ts"),
      source: syncedMigration(
        up(
          `await db.schema.alterTable("note").addPrimaryKeyConstraint("note_pk", ["org_id", "id"]).execute();`,
        ),
      ),
      problems: [{ says: says.key }],
    },
  ],
});
