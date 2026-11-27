import { Command } from "@nestjs/cqrs";
import type { ReopenCommentThreadResponseDto } from "@repo/core/modules/comment/commands/reopen-comment-thread/reopen-comment-thread.response.dto";

export interface ReopenCommentThreadProps {
  threadId: string;
}

export class ReopenCommentThreadCommand extends Command<ReopenCommentThreadResponseDto> {
  public constructor(public readonly props: ReopenCommentThreadProps) {
    super();
  }
}
