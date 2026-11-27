import { Inject, Injectable } from "@nestjs/common";
import {
  COMMENT_DB,
  type CommentDb,
} from "@repo/core/modules/comment/database/comment.tables";

@Injectable()
export class CommentOutboxTargetService {
  public constructor(@Inject(COMMENT_DB) private readonly db: CommentDb) {}

  public async open(orgId: string): Promise<void> {
    await this.db
      .deleteFrom("comment_outbox_target")
      .where("org_id", "<>", orgId)
      .execute();
    await this.db
      .insertInto("comment_outbox_target")
      .values({ org_id: orgId })
      .onConflict((conflict) => conflict.column("org_id").doNothing())
      .execute();
  }

  public async close(): Promise<void> {
    await this.db.deleteFrom("comment_outbox_target").execute();
  }
}
