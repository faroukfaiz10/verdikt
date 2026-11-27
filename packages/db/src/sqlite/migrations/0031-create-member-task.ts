import { type Kysely, sql } from "kysely";

export const acknowledged = {
  rawSql:
    "kysely's schema builder has no STRICT option, and `strict` is a fixed SQLite keyword that every SQLite since 3.37 reads the same way.",
};

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .createTable("member_task")
    .addColumn("id", "text", (column) => column.primaryKey().notNull())
    .addColumn("org_id", "text", (column) => column.notNull())
    .addColumn("owner", "text", (column) => column.notNull())
    .addColumn("title", "text", (column) => column.notNull())
    .addColumn("repo_name", "text", (column) => column.notNull())
    .addColumn("branch", "text")
    .addColumn("archived_at", "text")
    .addColumn("created_at", "text", (column) => column.notNull())
    .addColumn("updated_at", "text", (column) => column.notNull())
    .modifyEnd(sql`strict`)
    .execute();
  await db.schema
    .createIndex("member_task_org_owner_index")
    .on("member_task")
    .columns(["org_id", "owner"])
    .execute();
  await db.schema
    .createTable("member_document")
    .addColumn("id", "text", (column) => column.primaryKey().notNull())
    .addColumn("org_id", "text", (column) => column.notNull())
    .addColumn("owner", "text", (column) => column.notNull())
    .addColumn("task_id", "text", (column) => column.notNull())
    .addColumn("path", "text", (column) => column.notNull())
    .addColumn("content_hash", "text", (column) => column.notNull())
    .addColumn("size", "integer", (column) => column.notNull())
    .addColumn("created_at", "text", (column) => column.notNull())
    .addColumn("updated_at", "text", (column) => column.notNull())
    .modifyEnd(sql`strict`)
    .execute();
  await db.schema
    .createIndex("member_document_task_path_index")
    .on("member_document")
    .columns(["task_id", "path"])
    .execute();
  await db.schema
    .createTable("member_task_outside")
    .addColumn("org_id", "text", (column) => column.notNull())
    .addColumn("task_id", "text", (column) => column.notNull())
    .addPrimaryKeyConstraint("member_task_outside_pkey", ["org_id", "task_id"])
    .modifyEnd(sql`strict`)
    .execute();
}
