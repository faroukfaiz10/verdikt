import { Inject, Injectable } from "@nestjs/common";
import {
  SYNC_ORGANISATION_REPOSITORY,
  type SyncOrganisationRepositoryPort,
} from "@repo/core/modules/sync/database/sync-organisation/sync-organisation.repository.port";
import type { SyncProgress } from "@repo/core/modules/sync/domain/sync-status/sync-status.types";
import { SyncOutboxesService } from "@repo/core/modules/sync/services/sync-outboxes/sync-outboxes.service";

const NOTHING_SENT = { sent: 0, total: 0 };

@Injectable()
export class SyncProgressService {
  public constructor(
    @Inject(SYNC_ORGANISATION_REPOSITORY)
    private readonly organisations: SyncOrganisationRepositoryPort,
    private readonly outboxes: SyncOutboxesService,
  ) {}

  public async progress(): Promise<SyncProgress> {
    const attached = await this.organisations.findAttached();
    if (attached === null) {
      return { upload: null, waiting: 0, lastSyncedAt: null };
    }
    return {
      upload:
        attached.stage === "live"
          ? null
          : {
              tasks: attached.upload?.tasks ?? NOTHING_SENT,
              documents: attached.upload?.documents ?? NOTHING_SENT,
            },
      waiting: await this.outboxes.waiting(attached.orgId),
      lastSyncedAt: attached.lastSyncedAt?.toISOString() ?? null,
    };
  }
}
