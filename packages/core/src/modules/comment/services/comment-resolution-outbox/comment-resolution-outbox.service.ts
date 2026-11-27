import { Inject, Injectable } from "@nestjs/common";
import {
  COMMENT_DB,
  type CommentDb,
} from "@repo/core/modules/comment/database/comment.tables";
import type {
  CommentResolutionEntry,
  CommentSent,
} from "@repo/core/modules/comment/services/comment-outbox/comment-outbox.types";

@Injectable()
export class CommentResolutionOutboxService {
  public constructor(@Inject(COMMENT_DB) private readonly db: CommentDb) {}

  public async page(
    orgId: string,
    limit: number,
  ): Promise<CommentResolutionEntry[]> {
    const rows = await this.db
      .selectFrom("comment_resolution_outbox")
      .selectAll()
      .where("org_id", "=", orgId)
      .orderBy("updated_at")
      .orderBy("thread_id")
      .limit(limit)
      .execute();
    return rows.map((row) => ({
      args: {
        id: row.thread_id,
        resolvedAt: row.resolved_at?.toISOString() ?? null,
        updatedAt: row.updated_at.toISOString(),
      },
      revision: row.revision,
    }));
  }

  public async acknowledge(
    orgId: string,
    sent: readonly CommentSent[],
  ): Promise<void> {
    if (sent.length === 0) {
      return;
    }
    await this.db
      .deleteFrom("comment_resolution_outbox")
      .where("org_id", "=", orgId)
      .where((where) =>
        where.or(
          sent.map(({ id, revision }) =>
            where.and([
              where("thread_id", "=", id),
              where("revision", "=", revision),
            ]),
          ),
        ),
      )
      .execute();
  }

  public async drop(orgId: string, ids: readonly string[]): Promise<void> {
    if (ids.length === 0) {
      return;
    }
    await this.db
      .deleteFrom("comment_resolution_outbox")
      .where("org_id", "=", orgId)
      .where("thread_id", "in", ids)
      .execute();
  }
}
