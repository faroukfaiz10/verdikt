import { Inject, Injectable } from "@nestjs/common";
import { CommandHandler, type ICommandHandler } from "@nestjs/cqrs";
import { ClockService } from "@repo/core/modules/clock/clock.service";
import { CoreConfigService } from "@repo/core/modules/config/config.service";

import { AccountsService } from "~/accounts/accounts.service";
import { AppendConversationChunkCommand } from "~/conversations/commands/append-conversation-chunk/append-conversation-chunk.command";
import type { AppendConversationChunkResponseDto } from "~/conversations/commands/append-conversation-chunk/append-conversation-chunk.response.dto";
import {
  ConversationCopyRepository,
  type LockedCopy,
  type NewChunk,
} from "~/conversations/database/conversation-copy.repository";
import { chunkKeyOf } from "~/conversations/domain/conversation-copy/chunk-key";
import {
  ConversationConflictException,
  ConversationHashMismatchException,
  ConversationStoreFullException,
  ConversationTooLargeException,
} from "~/conversations/domain/conversation-copy/conversation-copy.exceptions";
import { ChunkDomainService } from "~/conversations/domain/services/chunk/chunk.domain-service";
import {
  BLOB_STORE_PORT,
  type BlobStorePort,
} from "~/documents/adapters/blob-store/blob-store.port";

@CommandHandler(AppendConversationChunkCommand)
@Injectable()
export class AppendConversationChunkCommandHandler implements ICommandHandler<AppendConversationChunkCommand> {
  public constructor(
    @Inject(BLOB_STORE_PORT) private readonly blobs: BlobStorePort,
    private readonly copies: ConversationCopyRepository,
    private readonly chunks: ChunkDomainService,
    private readonly accounts: AccountsService,
    private readonly config: CoreConfigService,
    private readonly clock: ClockService,
  ) {}

  public async execute({
    props,
  }: AppendConversationChunkCommand): Promise<AppendConversationChunkResponseDto> {
    const read = await this.chunks.read(props);
    if (read === "too-large") {
      throw new ConversationTooLargeException();
    }
    if (read === "hash-mismatch") {
      throw new ConversationHashMismatchException();
    }
    const chunk: NewChunk = {
      organizationId: this.accounts.organizationId(),
      owner: props.memberId,
      taskId: props.taskId,
      sessionId: props.sessionId,
      conversationId: props.conversationId,
      seq: props.seq,
      start: props.start,
      rawSize: read.rawSize,
      storedSize: props.gzipped.length,
      hash: props.hash,
      at: this.clock.now(),
    };
    await this.copies.withCopy(props.copyId, async (copy) => {
      if ((await this.admit(copy, chunk)) === "already") {
        return;
      }
      const kept = await copy.keptBytes(chunk.organizationId);
      const cap = this.config.getConversationsMaxBytes();
      if (!this.chunks.hasRoom({ kept, storedSize: chunk.storedSize, cap })) {
        throw new ConversationStoreFullException();
      }
      await this.blobs.put({
        key: chunkKeyOf({
          organizationId: chunk.organizationId,
          copyId: props.copyId,
          seq: chunk.seq,
          hash: chunk.hash,
        }),
        bytes: props.gzipped,
      });
      await copy.addChunk(chunk);
    });
    return { stored: true };
  }

  private async admit(
    copy: LockedCopy,
    chunk: NewChunk,
  ): Promise<"append" | "already"> {
    const verdict = this.chunks.judge({
      head: await copy.head(),
      claim: chunk,
      held: await copy.held(chunk.seq),
    });
    if (verdict === "conflict") {
      throw new ConversationConflictException();
    }
    if (verdict === "too-large") {
      throw new ConversationTooLargeException();
    }
    if (verdict === "create") {
      return (await copy.open(chunk)) ? "append" : this.admit(copy, chunk);
    }
    return verdict;
  }
}
