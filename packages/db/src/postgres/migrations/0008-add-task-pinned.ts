import type { Kysely } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .alterTable("task")
    .addColumn("pinned", "boolean", (column) =>
      column.notNull().defaultTo(false),
    )
    .execute();
}
