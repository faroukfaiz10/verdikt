import { Injectable } from "@nestjs/common";
import type {
  SyncOutbox,
  SyncSent,
  SyncUploadPageInput,
  SyncUploadScope,
} from "@repo/core/libs/sync/sync-outbox";
import type {
  DocumentSaveArgs,
  DocumentUploadKind,
} from "@repo/core/modules/document/domain/document/document.types";
import { DocumentOutboxService } from "@repo/core/modules/document/services/document-outbox/document-outbox.service";
import { DocumentScanService } from "@repo/core/modules/document/services/document-scan/document-scan.service";
import { DocumentWatchService } from "@repo/core/modules/document/services/document-watch/document-watch.service";

export const DOCUMENT_PAGE_SIZE = 20;

type DocumentSyncOutbox = SyncOutbox<DocumentSaveArgs>;

type Queue = Pick<
  DocumentSyncOutbox,
  "open" | "close" | "waiting" | "restamp" | "outboxPage"
>;

const NO_QUEUE: Queue = {
  open: () => Promise.resolve(),
  close: () => Promise.resolve(),
  waiting: () => Promise.resolve(0),
  restamp: () => Promise.resolve(false),
  outboxPage: () => Promise.resolve([]),
};

@Injectable()
export class DocumentSyncOutboxesService {
  readonly #outboxes: readonly DocumentSyncOutbox[];

  public constructor(
    private readonly outbox: DocumentOutboxService,
    private readonly scans: DocumentScanService,
    private readonly watch: DocumentWatchService,
  ) {
    const queue: Queue = {
      open: (orgId) => outbox.open(orgId),
      close: () => outbox.close(),
      waiting: (orgId) => outbox.waiting(orgId),
      restamp: (writer, limit) => outbox.restamp(writer, limit),
      outboxPage: (orgId, limit) =>
        outbox.outboxPage(orgId, Math.min(limit, DOCUMENT_PAGE_SIZE)),
    };
    this.#outboxes = [
      this.of("displayed", queue),
      this.of("markdown", NO_QUEUE),
      this.of("html", NO_QUEUE),
    ];
  }

  public all(): readonly DocumentSyncOutbox[] {
    return this.#outboxes;
  }

  private of(kind: DocumentUploadKind, queue: Queue): DocumentSyncOutbox {
    return {
      name: "document.save",
      ...queue,
      uploadPage: (input) => this.uploadPage(kind, input),
      uploadCount: (scope) => this.uploadCount(kind, scope),
      acknowledge: (orgId, sent) => this.acknowledge(orgId, sent),
      drop: (orgId, ids) => this.drop(orgId, ids),
    };
  }

  private uploadPage(
    kind: DocumentUploadKind,
    input: SyncUploadPageInput,
  ): Promise<DocumentSaveArgs[]> {
    return this.outbox.uploadPage({
      ...input,
      kind,
      limit: Math.min(input.limit, DOCUMENT_PAGE_SIZE),
      watched: this.watchedFor(kind),
    });
  }

  private uploadCount(
    kind: DocumentUploadKind,
    scope: SyncUploadScope,
  ): Promise<number> {
    return this.outbox.uploadCount(scope, {
      kind,
      watched: this.watchedFor(kind),
    });
  }

  private watchedFor(kind: DocumentUploadKind): readonly string[] {
    return kind === "displayed" ? this.watch.watchedTaskIds() : [];
  }

  private async acknowledge(
    orgId: string,
    sent: readonly SyncSent[],
  ): Promise<void> {
    await this.outbox.acknowledge(orgId, sent);
    await this.scans.recheck(sent.map(({ id }) => id));
  }

  private async drop(orgId: string, ids: readonly string[]): Promise<void> {
    await this.outbox.drop(orgId, ids);
    await this.scans.forget(ids);
  }
}
