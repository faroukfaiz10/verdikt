import { Injectable } from "@nestjs/common";
import type {
  DocumentOutboxEntry,
  DocumentPageInput,
  DocumentReadInput,
  DocumentReading,
  DocumentSaveArgs,
  DocumentSent,
  DocumentUploadScope,
} from "@repo/core/modules/document/domain/document/document.types";
import { ShareableDocumentDomainService } from "@repo/core/modules/document/domain/services/shareable-document/shareable-document.domain-service";
import type { WorktreeFileListResponseDto } from "@repo/core/modules/document/queries/list-worktree-files/list-worktree-files.response.dto";
import type { FileContentResponseDto } from "@repo/core/modules/document/queries/read-document/read-document.response.dto";
import { DocumentFactsService } from "@repo/core/modules/document/services/document-facts/document-facts.service";
import { DocumentListService } from "@repo/core/modules/document/services/document-list/document-list.service";
import { DocumentOutboxService } from "@repo/core/modules/document/services/document-outbox/document-outbox.service";
import { DocumentScanService } from "@repo/core/modules/document/services/document-scan/document-scan.service";
import {
  type DocumentSourceFile,
  DocumentSourceService,
} from "@repo/core/modules/document/services/document-source/document-source.service";
import {
  type DocumentListChangeResponseDto,
  DocumentWatchService,
  type WatchDocumentListInput,
  type WatchDocumentsOptions,
} from "@repo/core/modules/document/services/document-watch/document-watch.service";
import {
  type FileBytes,
  FileContentService,
} from "@repo/core/modules/document/services/file-content/file-content.service";
import { OutsideDocumentService } from "@repo/core/modules/document/services/outside-document/outside-document.service";
import { TaskFolderSignalService } from "@repo/core/modules/document/services/task-folder-signal/task-folder-signal.service";
import {
  type WatchWorktreeFilesInput,
  type WatchWorktreeFilesOptions,
  WorktreeFileListService,
} from "@repo/core/modules/document/services/worktree-file-list/worktree-file-list.service";
import type { LoggerPort } from "@repo/core/modules/logging/adapters/logger/logger.port";
import { LoggingService } from "@repo/core/modules/logging/logging.service";
import type { WriteIdentity } from "@repo/core/modules/preference/preference.service";
import type { ShareableTask } from "@repo/core/modules/task/task.service";

export type {
  DocumentOutboxEntry,
  DocumentPageInput,
  DocumentReadInput,
  DocumentReading,
  DocumentSaveArgs,
  DocumentSent,
  DocumentUploadKind,
  DocumentUploadScope,
} from "@repo/core/modules/document/domain/document/document.types";

export type {
  DocumentListChangeResponseDto,
  WatchDocumentListInput,
  WatchDocumentsOptions,
} from "@repo/core/modules/document/services/document-watch/document-watch.service";

export type {
  WatchWorktreeFilesInput,
  WatchWorktreeFilesOptions,
} from "@repo/core/modules/document/services/worktree-file-list/worktree-file-list.service";

export type { DocumentSourceFile, FileBytes };

export type FileContent = FileContentResponseDto;

export interface ListedDocument {
  path: string;
  contentHash: string;
}

export interface ArchivableDocuments {
  count: number | null;
  outsidePaths: string[];
}

@Injectable()
export class DocumentService {
  private readonly logger: LoggerPort;

  public constructor(
    private readonly watch: DocumentWatchService,
    private readonly files: WorktreeFileListService,
    private readonly signals: TaskFolderSignalService,
    private readonly list: DocumentListService,
    private readonly outside: OutsideDocumentService,
    private readonly outbox: DocumentOutboxService,
    private readonly source: DocumentSourceService,
    private readonly scans: DocumentScanService,
    private readonly shareable: ShareableDocumentDomainService,
    private readonly facts: DocumentFactsService,
    private readonly contents: FileContentService,
    logging: LoggingService,
  ) {
    this.logger = logging.child({ context: "document" });
  }

  public watchList(
    input: WatchDocumentListInput,
    options: WatchDocumentsOptions,
  ): AsyncGenerator<DocumentListChangeResponseDto> {
    return this.watch.watchList(input, options);
  }

  public watchFiles(
    input: WatchWorktreeFilesInput,
    options: WatchWorktreeFilesOptions,
  ): AsyncGenerator<WorktreeFileListResponseDto> {
    return this.files.watchFiles(input, options);
  }

  public updatedAts(taskIds: readonly string[]): Promise<Map<string, Date[]>> {
    return this.facts.updatedAts(taskIds);
  }

  public fileOf(file: FileBytes): Promise<FileContent> {
    return this.contents.fileOf(file);
  }

  public readingOf(
    file: Omit<FileBytes, "modifiedAt">,
  ): DocumentReading | null {
    return this.list.readingOf(file);
  }

  public rescan(taskId: string): Promise<void> {
    return this.signals.rescan(taskId);
  }

  public countShareable(task: ShareableTask): Promise<number> {
    return this.list.countShareable(task);
  }

  public async archivable(taskId: string): Promise<ArchivableDocuments> {
    const outside = await this.outside.of(taskId);
    const count = await this.list.read(taskId).then(
      (listed) => listed.documents.length,
      (error: unknown) => {
        this.logger.error("the documents of a task could not be counted", {
          taskId,
          err: error,
        });
        return null;
      },
    );
    return {
      count,
      outsidePaths: outside.added.map((document) => document.path),
    };
  }

  public shareableFiles(
    task: ShareableTask,
  ): Promise<DocumentSourceFile[] | null> {
    return this.source.files(task);
  }

  public keptShareableFiles(taskId: string): Promise<string[] | null> {
    return this.source.keptFiles(taskId);
  }

  public restorable<Listed extends ListedDocument>(
    taskId: string,
    listed: readonly Listed[],
  ): Promise<Listed[] | null> {
    return this.source.restorable(taskId, listed);
  }

  public async accepts(
    { path, contentHash }: ListedDocument,
    bytes: Uint8Array,
  ): Promise<boolean> {
    const content = await this.shareable.contentOf(path, bytes);
    return content?.contentHash === contentHash;
  }

  public openOutbox(orgId: string): Promise<void> {
    return this.outbox.open(orgId);
  }

  public closeOutbox(): Promise<void> {
    return this.outbox.close();
  }

  public restamp(identity: WriteIdentity, limit: number): Promise<boolean> {
    return this.outbox.restamp(identity, limit);
  }

  public scan(taskId: string): Promise<void> {
    return this.scans.scan(taskId);
  }

  public inventory(scope: DocumentUploadScope): Promise<number> {
    return this.scans.inventory(scope);
  }

  public uploadPage(input: DocumentPageInput): Promise<DocumentSaveArgs[]> {
    return this.outbox.uploadPage({
      ...input,
      watched: input.kind === "displayed" ? this.watch.watchedTaskIds() : [],
    });
  }

  public uploadCount(scope: DocumentUploadScope): Promise<number> {
    return this.outbox.uploadCount(scope);
  }

  public outboxPage(
    orgId: string,
    limit: number,
  ): Promise<DocumentOutboxEntry[]> {
    return this.outbox.outboxPage(orgId, limit);
  }

  public async acknowledge(
    orgId: string,
    sent: readonly DocumentSent[],
  ): Promise<void> {
    await this.outbox.acknowledge(orgId, sent);
    await this.scans.recheck(sent.map(({ id }) => id));
  }

  public async drop(orgId: string, ids: readonly string[]): Promise<void> {
    await this.outbox.drop(orgId, ids);
    await this.scans.forget(ids);
  }

  public refuse(document: DocumentReadInput): Promise<void> {
    return this.scans.refuse(document);
  }

  public async read(input: DocumentReadInput): Promise<Uint8Array | null> {
    const maxBytes = this.shareable.maxBytesOf(input.path);
    if (maxBytes === null) {
      return null;
    }
    const read = await this.source.read({ ...input, maxBytes });
    return read?.complete === true ? read.bytes : null;
  }

  public readKept(input: DocumentReadInput): Promise<Uint8Array | null> {
    const maxBytes = this.shareable.maxBytesOf(input.path);
    return maxBytes === null
      ? Promise.resolve(null)
      : this.source.readKept({ ...input, maxBytes });
  }
}
