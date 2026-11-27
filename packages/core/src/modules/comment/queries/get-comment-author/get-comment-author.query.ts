import { Query } from "@nestjs/cqrs";
import type { GetCommentAuthorResponseDto } from "@repo/core/modules/comment/queries/get-comment-author/get-comment-author.response.dto";

export class GetCommentAuthorQuery extends Query<GetCommentAuthorResponseDto> {}
