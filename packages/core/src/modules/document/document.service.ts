import { Injectable } from "@nestjs/common";
import type { DocumentReading } from "@repo/core/modules/document/domain/document/document.types";
import type { WorktreeFileListResponseDto } from "@repo/core/modules/document/queries/list-worktree-files/list-worktree-files.response.dto";
import type { FileContentResponseDto } from "@repo/core/modules/document/queries/read-document/read-document.response.dto";
import { DocumentListService } from "@repo/core/modules/document/services/document-list/document-list.service";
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
import {
  type TaskFolderSignalHandler,
  TaskFolderSignalService,
} from "@repo/core/modules/document/services/task-folder-signal/task-folder-signal.service";
import {
  type WatchWorktreeFilesInput,
  type WatchWorktreeFilesOptions,
  WorktreeFileListService,
} from "@repo/core/modules/document/services/worktree-file-list/worktree-file-list.service";
import type { LoggerPort } from "@repo/core/modules/logging/adapters/logger/logger.port";
import { LoggingService } from "@repo/core/modules/logging/logging.service";

export type {
  DocumentListChangeResponseDto,
  WatchDocumentListInput,
  WatchDocumentsOptions,
} from "@repo/core/modules/document/services/document-watch/document-watch.service";

export type {
  WatchWorktreeFilesInput,
  WatchWorktreeFilesOptions,
} from "@repo/core/modules/document/services/worktree-file-list/worktree-file-list.service";

export type { DocumentReading } from "@repo/core/modules/document/domain/document/document.types";

export type { FileBytes, TaskFolderSignalHandler };

export type FileContent = FileContentResponseDto;

export interface ArchivableDocuments {
  count: number | null;
  outsidePaths: string[];
}

@Injectable()
export class DocumentService {
  public readonly extensions: readonly string[];
  private readonly logger: LoggerPort;

  public constructor(
    private readonly watch: DocumentWatchService,
    private readonly files: WorktreeFileListService,
    private readonly signals: TaskFolderSignalService,
    private readonly list: DocumentListService,
    private readonly outside: OutsideDocumentService,
    private readonly contents: FileContentService,
    logging: LoggingService,
  ) {
    this.extensions = list.extensions;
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

  public onTaskFolderSignal(handler: TaskFolderSignalHandler): void {
    this.signals.handle(handler);
  }

  public watchedTaskIds(): string[] {
    return this.watch.watchedTaskIds();
  }

  public async addedPaths(taskId: string): Promise<string[]> {
    const outside = await this.outside.of(taskId);
    return outside.added.map((document) => document.path);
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
}
