import type { Kysely } from "kysely";

export const acknowledged = {
  locking:
    "the Postgres task table was never released: no server runs these migrations before step 9 of the MVP, so the index blocks no write.",
};

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .alterTable("task")
    .addColumn("sync_seq", "bigint", (column) => column.notNull().defaultTo(0))
    .execute();
  await db.schema
    .createIndex("task_sync_seq_index")
    .on("task")
    .columns(["org_id", "sync_seq"])
    .execute();
}
