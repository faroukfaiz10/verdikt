import { Command } from "@nestjs/cqrs";
import type { ResolveCommentThreadResponseDto } from "@repo/core/modules/comment/commands/resolve-comment-thread/resolve-comment-thread.response.dto";

export interface ResolveCommentThreadProps {
  threadId: string;
}

export class ResolveCommentThreadCommand extends Command<ResolveCommentThreadResponseDto> {
  public constructor(public readonly props: ResolveCommentThreadProps) {
    super();
  }
}
