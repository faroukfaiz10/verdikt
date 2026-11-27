import { suite } from "../../kit/cases.js";
import { createNote, inDb, migration, up } from "./db-sandbox.js";
import { destructiveChangeIsAcknowledged as rule } from "./destructive-change-is-acknowledged.js";

const file = inDb("postgres/migrations/0002-drop-draft.ts");
const acknowledged = `export const acknowledged = { destructive: "drafts were never released" };`;
const says = {
  needs:
    /loses data or breaks the code already released.*`export const acknowledged = \{ destructive: "why this is safe" \}`/,
  stale:
    /`acknowledged\.destructive` acknowledges something this migration does not do/,
};

const destructive = [
  `await db.schema.dropTable("draft").execute();`,
  `await db.schema.alterTable("note").dropColumn("title").execute();`,
  `await db.schema.alterTable("note").renameColumn("body", "text").execute();`,
  `await db.schema.alterTable("note").renameTo("memo").execute();`,
  `await db.schema.dropIndex("note_owner_index").execute();`,
  `await db.schema.dropType("visibility").execute();`,
  `await db.schema.dropSchema("archive").cascade().execute();`,
  `await db.schema.alterTable("note").addColumn("title", "text", (column) => column.notNull()).execute();`,
  `await db.schema.alterTable("note").addColumn("title", "text", (column) => { return column.notNull(); }).execute();`,
];

suite(rule, {
  accepts: [
    { title: "a migration that creates a table", file, source: createNote },
    ...destructive.map((line) => ({
      title: `an acknowledged ${line}`,
      file,
      source: migration(acknowledged, up(line)),
    })),
    {
      title: "a NOT NULL column added with a default",
      file,
      source: migration(
        up(
          `await db.schema.alterTable("note").addColumn("title", "text", (column) => column.notNull().defaultTo("")).execute();`,
        ),
      ),
    },
    {
      title: "a nullable column added",
      file,
      source: migration(
        up(
          `await db.schema.alterTable("note").addColumn("title", "text").execute();`,
        ),
      ),
    },
    {
      title: "a NOT NULL column in a new table",
      file,
      source: migration(
        up(
          `await db.schema.createTable("note").addColumn("body", "text", (column) => column.notNull()).execute();`,
        ),
      ),
    },
    {
      title: "a drop outside a migration",
      file: inDb("migrator/database-migrator.spec.ts"),
      source: `await db.schema.dropTable("draft").execute();`,
    },
  ],
  rejects: [
    ...destructive.map((line) => ({
      title: `an unacknowledged ${line}`,
      file,
      source: migration(up(line)),
      problems: [{ says: says.needs, line: 4 }],
    })),
    {
      title: "an acknowledgement with an empty reason",
      file,
      source: migration(
        `export const acknowledged = { destructive: "" };`,
        up(destructive[0]),
      ),
      problems: [{ says: says.needs }],
    },
    {
      title: "an acknowledgement of a migration that destroys nothing",
      file,
      source: migration(
        acknowledged,
        up(
          `await db.schema.createTable("note").addColumn("id", "text").execute();`,
        ),
      ),
      problems: [{ says: says.stale, line: 3 }],
    },
  ],
});
