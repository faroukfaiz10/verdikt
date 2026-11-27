import type { Kysely } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .alterTable("session")
    .addColumn("marked_unread", "integer", (column) =>
      column.notNull().defaultTo(0),
    )
    .execute();
}
