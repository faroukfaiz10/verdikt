import { Module } from "@nestjs/common";
import { CoreConfigService } from "@repo/core/modules/config/config.service";
import { CoreDatabaseModule } from "@repo/core/modules/database/database.module";

import { AccountsModule } from "~/accounts/accounts.module";
import { AppendConversationChunkCommandHandler } from "~/conversations/commands/append-conversation-chunk/append-conversation-chunk.command-handler";
import { ConversationCopyRepository } from "~/conversations/database/conversation-copy.repository";
import { CONVERSATIONS_DB } from "~/conversations/database/conversations.tables";
import { ChunkDomainService } from "~/conversations/domain/services/chunk/chunk.domain-service";
import { BLOB_STORE_PORT } from "~/documents/adapters/blob-store/blob-store.port";
import { DiskBlobStoreAdapter } from "~/documents/adapters/blob-store/disk-blob-store.adapter";

@Module({
  imports: [AccountsModule],
  providers: [
    CoreDatabaseModule.provideTables(CONVERSATIONS_DB),
    ConversationCopyRepository,
    ChunkDomainService,
    AppendConversationChunkCommandHandler,
    {
      provide: DiskBlobStoreAdapter,
      useFactory: (config: CoreConfigService) =>
        new DiskBlobStoreAdapter({ root: config.getBlobDir() }),
      inject: [CoreConfigService],
    },
    { provide: BLOB_STORE_PORT, useExisting: DiskBlobStoreAdapter },
  ],
})
export class ConversationsModule {}
