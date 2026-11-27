import { SyncedTableColumns } from "@repo/db/synced-table/synced-table";
import type { Kysely } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  const synced = new SyncedTableColumns("postgres");
  await synced
    .addTo(db.schema.createTable("task"))
    .addColumn("title", "text", (column) => column.notNull())
    .addColumn("repo_name", "text", (column) => column.notNull())
    .addColumn("branch", "text")
    .addColumn("position", "double precision", (column) => column.notNull())
    .execute();
  await synced.createSyncIndex(db.schema, "task").execute();
}
