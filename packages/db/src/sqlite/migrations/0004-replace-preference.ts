import type { Kysely } from "kysely";

export const acknowledged = {
  destructive:
    "0003 copied every row of `preference` into `preference_strict` in the same transaction, so dropping the old table loses nothing, and the rename gives the code back the table name it was released against.",
};

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema.dropTable("preference").execute();
  await db.schema
    .alterTable("preference_strict")
    .renameTo("preference")
    .execute();
}
