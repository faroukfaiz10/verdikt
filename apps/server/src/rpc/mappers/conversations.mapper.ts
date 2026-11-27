import type {
  ConversationChunkInput,
  ConversationChunkStored,
} from "@repo/server-contract/conversations.contract";

import type { Viewer } from "~/access/viewer";
import { AppendConversationChunkCommand } from "~/conversations/commands/append-conversation-chunk/append-conversation-chunk.command";
import type { AppendConversationChunkResponseDto } from "~/conversations/commands/append-conversation-chunk/append-conversation-chunk.response.dto";

export async function toAppendConversationChunkCommand(
  input: ConversationChunkInput,
  viewer: Viewer,
): Promise<AppendConversationChunkCommand> {
  return new AppendConversationChunkCommand({
    memberId: viewer.memberId,
    copyId: input.query.copy,
    conversationId: input.query.conversation,
    sessionId: input.query.session,
    taskId: input.query.task,
    seq: input.query.seq,
    start: input.query.start,
    hash: input.query.hash,
    gzipped: new Uint8Array(await input.body.arrayBuffer()),
  });
}

export function toChunkStored(
  appended: AppendConversationChunkResponseDto,
): ConversationChunkStored {
  return { stored: appended.stored };
}
