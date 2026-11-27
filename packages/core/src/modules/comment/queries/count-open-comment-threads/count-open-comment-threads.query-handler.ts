import { Inject, Injectable } from "@nestjs/common";
import { type IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import {
  COMMENT_DB,
  type CommentDb,
} from "@repo/core/modules/comment/database/comment.tables";
import { CountOpenCommentThreadsQuery } from "@repo/core/modules/comment/queries/count-open-comment-threads/count-open-comment-threads.query";
import type { CountOpenCommentThreadsResponseDto } from "@repo/core/modules/comment/queries/count-open-comment-threads/count-open-comment-threads.response.dto";

@QueryHandler(CountOpenCommentThreadsQuery)
@Injectable()
export class CountOpenCommentThreadsQueryHandler implements IQueryHandler<CountOpenCommentThreadsQuery> {
  public constructor(@Inject(COMMENT_DB) private readonly db: CommentDb) {}

  public async execute({
    props,
  }: CountOpenCommentThreadsQuery): Promise<CountOpenCommentThreadsResponseDto> {
    const rows = await this.db
      .selectFrom("comment_thread")
      .select((eb) => ["path", eb.fn.countAll<number>().as("open")])
      .where("task_id", "=", props.taskId)
      .where("resolved_at", "is", null)
      .where("deleted_at", "is", null)
      .groupBy("path")
      .orderBy("path")
      .execute();
    return {
      counts: rows.map((row) => ({ path: row.path, open: row.open })),
    };
  }
}
