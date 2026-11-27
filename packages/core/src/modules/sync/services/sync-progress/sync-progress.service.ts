import { Inject, Injectable } from "@nestjs/common";
import { CommentService } from "@repo/core/modules/comment/comment.service";
import {
  SYNC_ORGANISATION_REPOSITORY,
  type SyncOrganisationRepositoryPort,
} from "@repo/core/modules/sync/database/sync-organisation/sync-organisation.repository.port";
import type { SyncProgress } from "@repo/core/modules/sync/domain/sync-status/sync-status.types";
import { TaskService } from "@repo/core/modules/task/task.service";

const NOTHING_SENT = { sent: 0, total: 0 };

@Injectable()
export class SyncProgressService {
  public constructor(
    @Inject(SYNC_ORGANISATION_REPOSITORY)
    private readonly organisations: SyncOrganisationRepositoryPort,
    private readonly tasks: TaskService,
    private readonly comments: CommentService,
  ) {}

  public async progress(): Promise<SyncProgress> {
    const attached = await this.organisations.findAttached();
    if (attached === null) {
      return { upload: null, waiting: 0, lastSyncedAt: null };
    }
    const counted = this.comments
      .syncOutboxes()
      .filter(({ name }) => name !== "commentThread.resolve");
    const [tasks, ...comments] = await Promise.all([
      this.tasks.waiting(attached.orgId),
      ...counted.map((outbox) => outbox.waiting(attached.orgId)),
    ]);
    return {
      upload:
        attached.stage === "live"
          ? null
          : {
              tasks: attached.upload?.tasks ?? NOTHING_SENT,
              documents: attached.upload?.documents ?? NOTHING_SENT,
            },
      waiting: comments.reduce((sum, count) => sum + count, tasks),
      lastSyncedAt: attached.lastSyncedAt?.toISOString() ?? null,
    };
  }
}
