import { SyncedTableColumns } from "@repo/db/synced-table/synced-table";
import type { Kysely } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  const synced = new SyncedTableColumns("sqlite");
  await synced
    .addTo(db.schema.createTable("document"))
    .addColumn("task_id", "text", (column) => column.notNull())
    .addColumn("path", "text", (column) => column.notNull())
    .addColumn("content_hash", "text", (column) => column.notNull())
    .addColumn("size", "integer", (column) => column.notNull())
    .execute();
  await synced.createSyncIndex(db.schema, "document").execute();
  await db.schema
    .createIndex("document_task_path_index")
    .on("document")
    .columns(["task_id", "path"])
    .unique()
    .execute();
}
