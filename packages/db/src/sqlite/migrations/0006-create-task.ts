import { SyncedTableColumns } from "@repo/db/synced-table/synced-table";
import type { Kysely } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  const synced = new SyncedTableColumns("sqlite");
  await synced
    .addTo(db.schema.createTable("task"))
    .addColumn("title", "text", (column) => column.notNull())
    .addColumn("repo_name", "text", (column) => column.notNull())
    .addColumn("branch", "text")
    .addColumn("position", "real", (column) => column.notNull())
    .execute();
  await synced.createSyncIndex(db.schema, "task").execute();
}
