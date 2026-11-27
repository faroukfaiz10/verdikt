import { type Kysely, sql } from "kysely";

export const acknowledged = {
  rawSql:
    "kysely's schema builder has no STRICT option, and `strict` is a fixed SQLite keyword that every SQLite since 3.37 reads the same way; the CHECK lists the six statuses as literals, which every SQLite reads the same way.",
};

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .createTable("script_run")
    .addColumn("id", "text", (column) => column.primaryKey().notNull())
    .addColumn("task_id", "text", (column) => column.notNull())
    .addColumn("script", "text", (column) => column.notNull())
    .addColumn("status", "text", (column) =>
      column
        .notNull()
        .check(
          sql`status in ('waiting', 'declined', 'running', 'passed', 'failed', 'absent')`,
        ),
    )
    .addColumn("failure", "text")
    .addColumn("exit_code", "integer")
    .addColumn("signal", "text")
    .addColumn("fingerprint", "text")
    .addColumn("started_at", "text")
    .addColumn("ended_at", "text")
    .addColumn("path_seen", "text")
    .addColumn("log", "text")
    .addColumn("created_at", "text", (column) => column.notNull())
    .addColumn("updated_at", "text", (column) => column.notNull())
    .modifyEnd(sql`strict`)
    .execute();
}
