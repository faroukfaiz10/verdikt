import { type Kysely, sql } from "kysely";

export const acknowledged = {
  rawSql:
    "kysely's schema builder has no STRICT option, and `strict` is a fixed SQLite keyword that every SQLite since 3.37 reads the same way.",
};

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .createTable("document_outbox")
    .addColumn("org_id", "text", (column) => column.notNull())
    .addColumn("document_id", "text", (column) => column.notNull())
    .addColumn("revision", "integer", (column) => column.notNull())
    .addPrimaryKeyConstraint("document_outbox_pkey", ["org_id", "document_id"])
    .modifyEnd(sql`strict`)
    .execute();
  await db.schema
    .createTable("document_outbox_target")
    .addColumn("org_id", "text", (column) => column.primaryKey().notNull())
    .modifyEnd(sql`strict`)
    .execute();
  await db.schema
    .createTable("document_file")
    .addColumn("task_id", "text", (column) => column.notNull())
    .addColumn("path", "text", (column) => column.notNull())
    .addColumn("stamp", "text", (column) => column.notNull())
    .addColumn("state", "text", (column) =>
      column.notNull().check(sql`state in ('tracked', 'refused')`),
    )
    .addPrimaryKeyConstraint("document_file_pkey", ["task_id", "path"])
    .modifyEnd(sql`strict`)
    .execute();
}
