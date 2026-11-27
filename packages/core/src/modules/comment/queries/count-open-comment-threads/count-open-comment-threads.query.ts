import { Query } from "@nestjs/cqrs";
import type { CountOpenCommentThreadsResponseDto } from "@repo/core/modules/comment/queries/count-open-comment-threads/count-open-comment-threads.response.dto";

export interface CountOpenCommentThreadsProps {
  taskId: string;
}

export class CountOpenCommentThreadsQuery extends Query<CountOpenCommentThreadsResponseDto> {
  public constructor(public readonly props: CountOpenCommentThreadsProps) {
    super();
  }
}
