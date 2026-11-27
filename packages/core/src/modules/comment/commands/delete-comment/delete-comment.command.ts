import { Command } from "@nestjs/cqrs";
import type { DeleteCommentResponseDto } from "@repo/core/modules/comment/commands/delete-comment/delete-comment.response.dto";

export interface DeleteCommentProps {
  threadId: string;
  commentId: string;
}

export class DeleteCommentCommand extends Command<DeleteCommentResponseDto> {
  public constructor(public readonly props: DeleteCommentProps) {
    super();
  }
}
