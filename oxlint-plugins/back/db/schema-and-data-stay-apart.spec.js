import { suite } from "../../kit/cases.js";
import { createNote, inDb, migration, up } from "./db-sandbox.js";
import { schemaAndDataStayApart as rule } from "./schema-and-data-stay-apart.js";

const file = inDb("postgres/migrations/0003-backfill-note-title.ts");
const says = /changes data in a migration that also changes the schema/;
const addTitle = `await db.schema.alterTable("note").addColumn("title", "text").execute();`;

suite(rule, {
  accepts: [
    { title: "a schema migration", file, source: createNote },
    {
      title: "a data migration",
      file,
      source: migration(
        up(
          `await db.updateTable("note").set({ title: "" }).where("title", "is", null).execute();`,
          `await db.deleteFrom("draft").execute();`,
        ),
      ),
    },
    {
      title: "schema and data in a spec",
      file: inDb("postgres/postgres.migrations.spec.ts"),
      source: `${addTitle}\nawait db.insertInto("note").values({}).execute();`,
    },
  ],
  rejects: [
    {
      title: "a schema change with every kind of data change",
      file,
      source: migration(
        up(
          addTitle,
          `await db.insertInto("note").values({ id: "n1" }).execute();`,
          `await db.replaceInto("note").values({ id: "n1" }).execute();`,
          `await db.updateTable("note").set({ title: "" }).execute();`,
          `await db.deleteFrom("note").execute();`,
          `await db.mergeInto("note").using("draft", "draft.id", "note.id").whenMatched().thenDelete().execute();`,
        ),
      ),
      problems: [
        { says: /`insertInto` changes data/, line: 5, column: 9 },
        { says: /`replaceInto` changes data/, line: 6 },
        { says: /`updateTable` changes data/, line: 7 },
        { says: /`deleteFrom` changes data/, line: 8 },
        { says: /`mergeInto` changes data/, line: 9 },
      ],
    },
    {
      title: "a data change before the schema change",
      file,
      source: migration(
        up(`await db.deleteFrom("draft").execute();`, addTitle),
      ),
      problems: [{ says }],
    },
  ],
});
