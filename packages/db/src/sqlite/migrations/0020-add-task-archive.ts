import type { Kysely } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema.alterTable("task").addColumn("archived_at", "text").execute();
  await db.schema
    .alterTable("task")
    .addColumn("archived_documents", "integer")
    .execute();
}
