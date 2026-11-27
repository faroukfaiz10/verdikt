import { basename } from "node:path";
import { StringDecoder } from "node:string_decoder";

import { Injectable } from "@nestjs/common";
import {
  FILE_READS_AT_ONCE,
  inBatches,
} from "@repo/core/libs/async/in-batches";
import type {
  DocumentHead,
  DocumentOffer,
  DocumentReading,
} from "@repo/core/modules/document/domain/document/document.types";
import type { OutsideDocumentAggregate } from "@repo/core/modules/document/domain/outside-document/outside-document.aggregate";
import { DocumentListDomainService } from "@repo/core/modules/document/domain/services/document-list/document-list.domain-service";
import type { ListDocumentsResponseDto } from "@repo/core/modules/document/queries/list-documents/list-documents.response.dto";
import { DocumentSourceService } from "@repo/core/modules/document/services/document-source/document-source.service";
import { OutsideDocumentService } from "@repo/core/modules/document/services/outside-document/outside-document.service";
import type { ShareableTask } from "@repo/core/modules/task/task.service";
import {
  type WorktreeFile,
  WorktreeService,
} from "@repo/core/modules/worktree/worktree.service";

interface OutsideDocumentsToRead {
  taskId: string;
  outside: readonly OutsideDocumentAggregate[];
  listed: ReadonlySet<string>;
}

interface ReadOutsideDocument {
  document: OutsideDocumentAggregate;
  file: WorktreeFile;
}

@Injectable()
export class DocumentListService {
  public readonly extensions: readonly string[];

  public constructor(
    private readonly worktrees: WorktreeService,
    private readonly documentList: DocumentListDomainService,
    private readonly outside: OutsideDocumentService,
    private readonly source: DocumentSourceService,
  ) {
    this.extensions = documentList.extensions;
  }

  public async read(taskId: string): Promise<ListDocumentsResponseDto> {
    const [entries, outside] = await Promise.all([
      this.worktrees.readTaskFolder(taskId, {
        extensions: this.documentList.extensions,
        headBytes: this.documentList.headBytes,
      }),
      this.outside.of(taskId),
    ]);
    const listed = new Set(entries.map((entry) => entry.path));
    const added = await this.readOutside({
      taskId,
      outside: outside.added,
      listed,
    });
    const offered = await this.readOutside({
      taskId,
      outside: outside.offers,
      listed,
    });
    const heads: DocumentHead[] = [
      ...entries.map((entry) => ({ ...entry, addedAt: null })),
      ...added.map(({ document, file }) => this.headOf(document, file)),
    ];
    const offers: DocumentOffer[] = offered
      .map(({ file }) => ({ path: file.path, modifiedAt: file.modifiedAt }))
      .toSorted(
        (one, other) => other.modifiedAt.getTime() - one.modifiedAt.getTime(),
      );
    return {
      documents: this.documentList.of(heads).map((document) => ({
        name: document.name,
        path: document.path,
        kind: document.kind,
        title: document.title,
        excerpt: document.excerpt,
        modifiedAt: document.modifiedAt.toISOString(),
        addedAt: document.addedAt?.toISOString() ?? null,
        initialPrompt: document.initialPrompt,
      })),
      offers: offers.map((offer) => ({
        path: offer.path,
        modifiedAt: offer.modifiedAt.toISOString(),
      })),
    };
  }

  public async countShareable(task: ShareableTask): Promise<number> {
    const named = { taskId: task.taskId, extensions: this.extensions };
    const kept = task.archived
      ? await this.worktrees.keptTaskFolderNames(named)
      : null;
    if (kept !== null) {
      return kept.length;
    }
    const files = task.archived ? null : await this.source.files(task);
    return (
      files?.length ?? (await this.worktrees.taskFolderNames(named)).length
    );
  }

  public readingOf({
    path,
    bytes,
  }: {
    path: string;
    bytes: Uint8Array;
  }): DocumentReading | null {
    return this.documentList.reading({
      name: basename(path),
      head: new StringDecoder("utf8").write(
        Buffer.from(bytes.subarray(0, this.documentList.headBytes)),
      ),
      initialPrompt: false,
    });
  }

  private async readOutside({
    taskId,
    outside,
    listed,
  }: OutsideDocumentsToRead): Promise<ReadOutsideDocument[]> {
    const read = await inBatches(
      outside.filter((document) => !listed.has(document.path)),
      {
        size: FILE_READS_AT_ONCE,
        map: async (document) => ({
          document,
          file: await this.worktrees.readFile(taskId, {
            path: document.path,
            maxBytes: this.documentList.headBytes,
            sniffBytes: this.documentList.headBytes,
          }),
        }),
      },
    );
    return read.flatMap(({ document, file }) =>
      file === null ? [] : [{ document, file }],
    );
  }

  private headOf(
    added: OutsideDocumentAggregate,
    file: WorktreeFile,
  ): DocumentHead {
    return {
      name: file.path,
      path: file.path,
      head: new StringDecoder("utf8").write(Buffer.from(file.bytes)),
      modifiedAt: file.modifiedAt,
      addedAt: added.addedAt,
      initialPrompt: false,
    };
  }
}
