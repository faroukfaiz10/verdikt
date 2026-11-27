import { Injectable } from "@nestjs/common";
import {
  type SyncOutbox,
  syncOutboxNamed,
} from "@repo/core/libs/sync/sync-outbox";
import { CommentService } from "@repo/core/modules/comment/comment.service";
import {
  type DocumentSaveArgs,
  DocumentService,
  type DocumentUploadKind,
} from "@repo/core/modules/document/document.service";
import type { WriteIdentity } from "@repo/core/modules/preference/preference.service";
import type {
  SyncUploadPhase,
  SyncUploadTotals,
} from "@repo/core/modules/sync/domain/sync-organisation/sync-organisation.types";
import { SyncDocumentCarryService } from "@repo/core/modules/sync/services/sync-document-carry/sync-document-carry.service";
import type {
  Carried,
  Lane,
  SyncArgs,
} from "@repo/core/modules/sync/services/sync-engine/sync-engine.types";
import { TaskService } from "@repo/core/modules/task/task.service";

export const RESTAMP_PAGE_SIZE = 500;

export const DOCUMENT_PAGE_SIZE = 20;

export interface SyncTotalsInput {
  orgId: string;
  since: Date | null;
}

function carriesNothing(
  _identity: WriteIdentity,
  rows: readonly SyncArgs[],
): Promise<Carried> {
  return Promise.resolve({ rows, refused: 0 });
}

function isDocumentSave(row: SyncArgs): row is DocumentSaveArgs {
  return "contentHash" in row;
}

function outboxLane(outbox: SyncOutbox): Lane {
  return {
    name: outbox.name,
    page: (input) => outbox.uploadPage(input),
    outboxPage: (orgId, limit) => outbox.outboxPage(orgId, limit),
    acknowledge: (orgId, sent) => outbox.acknowledge(orgId, sent),
    drop: (orgId, ids) => outbox.drop(orgId, ids),
    carry: carriesNothing,
  };
}

interface DocumentLaneInput {
  documents: DocumentService;
  carry: SyncDocumentCarryService;
  kind: DocumentUploadKind;
}

function documentLane({ documents, carry, kind }: DocumentLaneInput): Lane {
  return {
    name: "document.save",
    page: (input) =>
      documents.uploadPage({
        ...input,
        kind,
        limit: Math.min(input.limit, DOCUMENT_PAGE_SIZE),
      }),
    outboxPage: (orgId, limit) =>
      documents.outboxPage(orgId, Math.min(limit, DOCUMENT_PAGE_SIZE)),
    acknowledge: (orgId, sent) => documents.acknowledge(orgId, sent),
    drop: (orgId, ids) => documents.drop(orgId, ids),
    carry: (identity, rows) =>
      carry.carry({ identity, rows: rows.filter(isDocumentSave) }),
  };
}

async function restampAll(
  page: (limit: number) => Promise<boolean>,
): Promise<void> {
  if (await page(RESTAMP_PAGE_SIZE)) {
    await restampAll(page);
  }
}

@Injectable()
export class SyncLanesService {
  private readonly lanes: Record<SyncUploadPhase, Lane>;
  private readonly commentOutboxes: readonly SyncOutbox[];

  public constructor(
    private readonly tasks: TaskService,
    comments: CommentService,
    private readonly documents: DocumentService,
    carry: SyncDocumentCarryService,
  ) {
    this.commentOutboxes = comments.syncOutboxes();
    this.lanes = {
      tasks: {
        name: "task.save",
        page: (input) => tasks.uploadPage(input),
        outboxPage: (orgId, limit) => tasks.outboxPage(orgId, limit),
        acknowledge: (orgId, sent) => tasks.acknowledge(orgId, sent),
        drop: (orgId, ids) => tasks.drop(orgId, ids),
        carry: carriesNothing,
      },
      threads: outboxLane(
        syncOutboxNamed(this.commentOutboxes, "commentThread.save"),
      ),
      comments: outboxLane(
        syncOutboxNamed(this.commentOutboxes, "comment.save"),
      ),
      resolutions: outboxLane(
        syncOutboxNamed(this.commentOutboxes, "commentThread.resolve"),
      ),
      displayed: documentLane({ documents, carry, kind: "displayed" }),
      markdown: documentLane({ documents, carry, kind: "markdown" }),
      html: documentLane({ documents, carry, kind: "html" }),
    };
  }

  public of(phase: SyncUploadPhase): Lane {
    return this.lanes[phase];
  }

  public async open(orgId: string): Promise<void> {
    await this.tasks.openOutbox(orgId);
    for (const outbox of this.commentOutboxes) {
      await outbox.open(orgId);
    }
    await this.documents.openOutbox(orgId);
  }

  public async close(): Promise<void> {
    await this.tasks.closeOutbox();
    for (const outbox of this.commentOutboxes) {
      await outbox.close();
    }
    await this.documents.closeOutbox();
  }

  public async restampAll(identity: WriteIdentity): Promise<void> {
    await restampAll((limit) => this.tasks.restamp(identity, limit));
    for (const outbox of this.commentOutboxes) {
      await restampAll((limit) => outbox.restamp(identity, limit));
    }
    await restampAll((limit) => this.documents.restamp(identity, limit));
  }

  public async totals(input: SyncTotalsInput): Promise<SyncUploadTotals> {
    const documents = await this.documents.inventory(input);
    return { tasks: await this.tasks.uploadCount(input), documents };
  }
}
