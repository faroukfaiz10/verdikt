import type { Kysely } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .alterTable("restore_run")
    .addColumn("kind", "text", (column) => column.notNull().defaultTo("task"))
    .execute();
  await db.schema.alterTable("restore_run").addColumn("base", "text").execute();
}
