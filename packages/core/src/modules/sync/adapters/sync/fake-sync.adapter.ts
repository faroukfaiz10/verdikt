import { readFile } from "node:fs/promises";

import {
  type FakeSyncScript,
  fakeSyncScriptSchema,
} from "@repo/core/modules/sync/adapters/sync/fake-sync.schema";
import type {
  DocumentContent,
  PokeListener,
  PokeWatch,
  PullResult,
  ServerDocument,
  SyncAnswer,
  SyncDocumentPutInput,
  SyncDocumentReadInput,
  SyncDocumentsInput,
  SyncMode,
  SyncPort,
  SyncPortStatus,
  SyncPullInput,
  SyncPushed,
  SyncPushInput,
  SyncSnapshot,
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

export class FakeSyncAdapter implements SyncPort {
  public constructor(
    private readonly session: SyncSessionService,
    private readonly scriptFile: string | null = null,
  ) {}

  public mode(): Promise<SyncMode> {
    return this.session.mode();
  }

  public async status(): Promise<SyncPortStatus> {
    const [facts, script] = await Promise.all([
      this.session.facts(),
      this.script(),
    ]);
    return { ...facts, played: script === null ? null : playedOf(script) };
  }

  public organisation(): Promise<SyncSnapshot> {
    return this.session.snapshot();
  }

  public push(input: SyncPushInput): Promise<SyncAnswer<SyncPushed>> {
    return this.session.push(input);
  }

  public pull(input: SyncPullInput): Promise<SyncAnswer<PullResult>> {
    return this.session.pull(input);
  }

  public watch(listener: PokeListener): PokeWatch {
    return this.session.watch(listener);
  }

  public putDocument(
    input: SyncDocumentPutInput,
  ): Promise<SyncAnswer<boolean>> {
    return this.session.putDocument(input);
  }

  public documents(
    input: SyncDocumentsInput,
  ): Promise<SyncAnswer<ServerDocument[]>> {
    return this.session.documents(input);
  }

  public readDocument(
    input: SyncDocumentReadInput,
  ): Promise<SyncAnswer<DocumentContent | null>> {
    return this.session.readDocument(input);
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
