import { type Kysely, sql } from "kysely";

export const acknowledged = {
  rawSql:
    "kysely's schema builder has no STRICT option, and `strict` is a fixed SQLite keyword that every SQLite since 3.37 reads the same way.",
};

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .createTable("restore_run")
    .addColumn("task_id", "text", (column) => column.primaryKey().notNull())
    .addColumn("session_id", "text")
    .addColumn("step", "text", (column) => column.notNull())
    .addColumn("documents", "integer")
    .addColumn("failure", "text")
    .addColumn("failure_detail", "text")
    .addColumn("created_at", "text", (column) => column.notNull())
    .addColumn("updated_at", "text", (column) => column.notNull())
    .modifyEnd(sql`strict`)
    .execute();
}
