import { readFile } from "node:fs/promises";

import {
  type FakeSyncScript,
  fakeSyncScriptSchema,
} from "@repo/core/modules/sync/adapters/sync/fake-sync.schema";
import { SessionSelectedSyncAdapter } from "@repo/core/modules/sync/adapters/sync/session-selected-sync.adapter";
import type {
  SyncPort,
  SyncPortStatus,
} from "@repo/core/modules/sync/adapters/sync/sync.port";
import type { SyncProgress } from "@repo/core/modules/sync/domain/sync-status/sync-status.types";
import type { SyncSessionService } from "@repo/core/modules/sync/services/sync-session/sync-session.service";

function playedOf({
  upload,
  waiting,
  lastSyncedAt,
}: FakeSyncScript): SyncProgress {
  const finished =
    upload !== null &&
    upload.tasks.sent >= upload.tasks.total &&
    upload.documents.sent >= upload.documents.total;
  return { upload: finished ? null : upload, waiting, lastSyncedAt };
}

export class FakeSyncAdapter
  extends SessionSelectedSyncAdapter
  implements SyncPort
{
  public constructor(
    session: SyncSessionService,
    private readonly scriptFile: string | null = null,
  ) {
    super(session);
  }

  public override async status(): Promise<SyncPortStatus> {
    const [status, script] = await Promise.all([super.status(), this.script()]);
    return { ...status, played: script === null ? null : playedOf(script) };
  }

  private async script(): Promise<FakeSyncScript | null> {
    if (this.scriptFile === null) {
      return null;
    }
    try {
      return fakeSyncScriptSchema.parse(
        JSON.parse(await readFile(this.scriptFile, "utf8")),
      );
    } catch {
      return null;
    }
  }
}
