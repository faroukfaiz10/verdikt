import type { Kysely } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  await db
    .insertInto("preference_strict")
    .columns(["name", "value", "created_at", "updated_at"])
    .expression(
      db
        .selectFrom("preference")
        .select(["name", "value", "created_at", "updated_at"]),
    )
    .execute();
}
