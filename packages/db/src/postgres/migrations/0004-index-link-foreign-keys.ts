import type { Kysely } from "kysely";

export const acknowledged = {
  locking:
    "the link table holds only the invitations and reset links an organisation has issued, a few rows, so building its two indexes blocks writes to it for an instant.",
};

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .createIndex("link_member_id_idx")
    .on("link")
    .column("member_id")
    .execute();
  await db.schema
    .createIndex("link_created_by_idx")
    .on("link")
    .column("created_by")
    .execute();
}
