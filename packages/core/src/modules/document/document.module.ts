import { Module } from "@nestjs/common";
import { CoreDatabaseModule } from "@repo/core/modules/database/database.module";
import { AddDocumentCommandHandler } from "@repo/core/modules/document/commands/add-document/add-document.command-handler";
import { DismissDocumentOfferCommandHandler } from "@repo/core/modules/document/commands/dismiss-document-offer/dismiss-document-offer.command-handler";
import { RemoveAddedDocumentCommandHandler } from "@repo/core/modules/document/commands/remove-added-document/remove-added-document.command-handler";
import { DOCUMENT_DB } from "@repo/core/modules/document/database/document.tables";
import { DocumentRepository } from "@repo/core/modules/document/database/document/document.repository";
import { DOCUMENT_REPOSITORY } from "@repo/core/modules/document/database/document/document.repository.port";
import { OutsideDocumentRepository } from "@repo/core/modules/document/database/outside-document/outside-document.repository";
import { OUTSIDE_DOCUMENT_REPOSITORY } from "@repo/core/modules/document/database/outside-document/outside-document.repository.port";
import { DocumentService } from "@repo/core/modules/document/document.service";
import { DocumentListDomainService } from "@repo/core/modules/document/domain/services/document-list/document-list.domain-service";
import { FileKindDomainService } from "@repo/core/modules/document/domain/services/file-kind/file-kind.domain-service";
import { ShareableDocumentDomainService } from "@repo/core/modules/document/domain/services/shareable-document/shareable-document.domain-service";
import { CheckPathsQueryHandler } from "@repo/core/modules/document/queries/check-paths/check-paths.query-handler";
import { ListDocumentsQueryHandler } from "@repo/core/modules/document/queries/list-documents/list-documents.query-handler";
import { ListWorktreeFilesQueryHandler } from "@repo/core/modules/document/queries/list-worktree-files/list-worktree-files.query-handler";
import { ReadDocumentQueryHandler } from "@repo/core/modules/document/queries/read-document/read-document.query-handler";
import { ReadWorktreeFileQueryHandler } from "@repo/core/modules/document/queries/read-worktree-file/read-worktree-file.query-handler";
import { DocumentFactsService } from "@repo/core/modules/document/services/document-facts/document-facts.service";
import { DocumentFilesService } from "@repo/core/modules/document/services/document-files/document-files.service";
import { DocumentListService } from "@repo/core/modules/document/services/document-list/document-list.service";
import { DocumentOutboxService } from "@repo/core/modules/document/services/document-outbox/document-outbox.service";
import { DocumentScanService } from "@repo/core/modules/document/services/document-scan/document-scan.service";
import { DocumentSessionService } from "@repo/core/modules/document/services/document-session/document-session.service";
import { DocumentSourceService } from "@repo/core/modules/document/services/document-source/document-source.service";
import { DocumentSyncOutboxesService } from "@repo/core/modules/document/services/document-sync-outboxes/document-sync-outboxes.service";
import { DocumentTurnService } from "@repo/core/modules/document/services/document-turn/document-turn.service";
import { DocumentWatchService } from "@repo/core/modules/document/services/document-watch/document-watch.service";
import { FileContentService } from "@repo/core/modules/document/services/file-content/file-content.service";
import { OutsideDocumentService } from "@repo/core/modules/document/services/outside-document/outside-document.service";
import { TaskFolderSignalService } from "@repo/core/modules/document/services/task-folder-signal/task-folder-signal.service";
import { WorktreeFileListService } from "@repo/core/modules/document/services/worktree-file-list/worktree-file-list.service";
import { CorePreferenceModule } from "@repo/core/modules/preference/preference.module";
import { CoreTaskModule } from "@repo/core/modules/task/task.module";
import { CoreWorktreeModule } from "@repo/core/modules/worktree/worktree.module";

@Module({
  imports: [CoreWorktreeModule, CoreTaskModule, CorePreferenceModule],
  providers: [
    CoreDatabaseModule.provideTables(DOCUMENT_DB),
    { provide: DOCUMENT_REPOSITORY, useClass: DocumentRepository },
    {
      provide: OUTSIDE_DOCUMENT_REPOSITORY,
      useClass: OutsideDocumentRepository,
    },
    DocumentListDomainService,
    FileKindDomainService,
    ShareableDocumentDomainService,
    FileContentService,
    OutsideDocumentService,
    DocumentFilesService,
    DocumentFactsService,
    DocumentOutboxService,
    DocumentSourceService,
    DocumentScanService,
    DocumentSyncOutboxesService,
    DocumentListService,
    TaskFolderSignalService,
    DocumentWatchService,
    WorktreeFileListService,
    DocumentTurnService,
    DocumentSessionService,
    DocumentService,
    ListDocumentsQueryHandler,
    ReadDocumentQueryHandler,
    ReadWorktreeFileQueryHandler,
    CheckPathsQueryHandler,
    ListWorktreeFilesQueryHandler,
    AddDocumentCommandHandler,
    RemoveAddedDocumentCommandHandler,
    DismissDocumentOfferCommandHandler,
  ],
  exports: [DocumentService],
})
export class CoreDocumentModule {}
