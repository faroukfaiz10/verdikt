import { type Kysely, sql } from "kysely";

export const acknowledged = {
  rawSql:
    "the CHECK lists the five statuses as literals, which every SQLite reads the same way, and kysely's schema builder has no other way to write one on a column it adds.",
};

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .alterTable("session")
    .addColumn("status", "text", (column) =>
      column
        .notNull()
        .defaultTo("idle")
        .check(
          sql`status in ('idle', 'working', 'unread', 'needs-input', 'failed')`,
        ),
    )
    .execute();
}
