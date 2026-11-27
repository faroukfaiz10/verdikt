import { Command } from "@nestjs/cqrs";

import type { AppendConversationChunkResponseDto } from "~/conversations/commands/append-conversation-chunk/append-conversation-chunk.response.dto";

export interface AppendConversationChunkProps {
  memberId: string;
  copyId: string;
  conversationId: string;
  sessionId: string;
  taskId: string;
  seq: number;
  start: number;
  hash: string;
  gzipped: Uint8Array;
}

export class AppendConversationChunkCommand extends Command<AppendConversationChunkResponseDto> {
  public constructor(public readonly props: AppendConversationChunkProps) {
    super();
  }
}
