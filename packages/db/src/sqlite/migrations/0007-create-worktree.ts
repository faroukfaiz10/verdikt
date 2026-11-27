import { type Kysely, sql } from "kysely";

export const acknowledged = {
  rawSql:
    "kysely's schema builder has no STRICT option, and `strict` is a fixed SQLite keyword that every SQLite since 3.37 reads the same way; the CHECK lists the three statuses as literals, which every SQLite reads the same way.",
};

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .createTable("worktree")
    .addColumn("task_id", "text", (column) => column.primaryKey().notNull())
    .addColumn("repo_id", "text", (column) =>
      column.notNull().references("repo.id"),
    )
    .addColumn("path", "text", (column) => column.notNull().unique())
    .addColumn("branch", "text", (column) => column.notNull())
    .addColumn("status", "text", (column) =>
      column.notNull().check(sql`status in ('creating', 'ready', 'failed')`),
    )
    .addColumn("failure", "text")
    .addColumn("created_at", "text", (column) => column.notNull())
    .addColumn("updated_at", "text", (column) => column.notNull())
    .modifyEnd(sql`strict`)
    .execute();
  await db.schema
    .createIndex("worktree_repo_id_index")
    .on("worktree")
    .column("repo_id")
    .execute();
}
