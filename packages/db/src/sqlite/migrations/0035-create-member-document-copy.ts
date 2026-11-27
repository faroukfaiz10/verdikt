import { type Kysely, sql } from "kysely";

export const acknowledged = {
  rawSql:
    "kysely's schema builder has no STRICT option, and `strict` is a fixed SQLite keyword that every SQLite since 3.37 reads the same way.",
};

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .createTable("member_document_copy")
    .addColumn("task_id", "text", (column) => column.notNull())
    .addColumn("path", "text", (column) => column.notNull())
    .addColumn("org_id", "text", (column) => column.notNull())
    .addColumn("content_hash", "text", (column) => column.notNull())
    .addColumn("copied_at", "text", (column) => column.notNull())
    .addPrimaryKeyConstraint("member_document_copy_pkey", ["task_id", "path"])
    .modifyEnd(sql`strict`)
    .execute();
}
