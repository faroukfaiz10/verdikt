import { Injectable } from "@nestjs/common";
import { type IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { ClockService } from "@repo/core/modules/clock/clock.service";
import { GetCommentAuthorQuery } from "@repo/core/modules/comment/queries/get-comment-author/get-comment-author.query";
import type { GetCommentAuthorResponseDto } from "@repo/core/modules/comment/queries/get-comment-author/get-comment-author.response.dto";
import { CommentAuthorService } from "@repo/core/modules/comment/services/comment-author/comment-author.service";

@QueryHandler(GetCommentAuthorQuery)
@Injectable()
export class GetCommentAuthorQueryHandler implements IQueryHandler<GetCommentAuthorQuery> {
  public constructor(
    private readonly authors: CommentAuthorService,
    private readonly clock: ClockService,
  ) {}

  public async execute(): Promise<GetCommentAuthorResponseDto> {
    const { id, name } = await this.authors.current(this.clock.now());
    return { id, name };
  }
}
