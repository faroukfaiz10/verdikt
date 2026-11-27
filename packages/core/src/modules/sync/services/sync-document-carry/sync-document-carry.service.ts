import { Inject, Injectable } from "@nestjs/common";
import { inBatches } from "@repo/core/libs/async/in-batches";
import {
  type DocumentSaveArgs,
  DocumentService,
} from "@repo/core/modules/document/document.service";
import type { LoggerPort } from "@repo/core/modules/logging/adapters/logger/logger.port";
import { LoggingService } from "@repo/core/modules/logging/logging.service";
import type { WriteIdentity } from "@repo/core/modules/preference/preference.service";
import {
  SYNC_PORT,
  type SyncPort,
} from "@repo/core/modules/sync/adapters/sync/sync.port";
import type { Carried } from "@repo/core/modules/sync/services/sync-engine/sync-engine.types";
import { documentContentHash } from "@repo/server-contract/document-content";

const UPLOADS_AT_ONCE = 4;

type CarryOutcome = "carried" | "moved" | "refused" | "unreachable";

export interface SyncDocumentCarryInput {
  identity: WriteIdentity;
  rows: readonly DocumentSaveArgs[];
}

@Injectable()
export class SyncDocumentCarryService {
  private readonly logger: LoggerPort;

  public constructor(
    @Inject(SYNC_PORT) private readonly sync: SyncPort,
    private readonly documents: DocumentService,
    logging: LoggingService,
  ) {
    this.logger = logging.child({ context: "sync" });
  }

  public async carry({
    identity,
    rows,
  }: SyncDocumentCarryInput): Promise<Carried | null> {
    const outcomes = await inBatches(rows, {
      size: UPLOADS_AT_ONCE,
      map: (row) => this.carryOne(identity, row),
    });
    if (outcomes.includes("unreachable")) {
      return null;
    }
    return {
      rows: rows.filter((_row, index) => outcomes[index] === "carried"),
      refused: outcomes.filter((outcome) => outcome === "refused").length,
    };
  }

  private async carryOne(
    identity: WriteIdentity,
    row: DocumentSaveArgs,
  ): Promise<CarryOutcome> {
    if (row.deletedAt !== null) {
      return "carried";
    }
    const bytes = await this.documents.read({
      taskId: row.taskId,
      path: row.path,
    });
    const hash = bytes === null ? null : await documentContentHash(bytes);
    if (bytes === null || hash !== row.contentHash) {
      await this.documents.scan(row.taskId);
      return "moved";
    }
    const answer = await this.sync.putDocument({
      identity,
      upload: { hash, bytes },
    });
    if (!answer.ok) {
      return "unreachable";
    }
    if (!answer.value) {
      this.logger.warn("the server refused the content of a document", {
        id: row.id,
      });
      await this.documents.refuse({ taskId: row.taskId, path: row.path });
      return "refused";
    }
    return "carried";
  }
}
