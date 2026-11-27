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
import type { SyncSessionService } from "@repo/core/modules/sync/services/sync-session/sync-session.service";

export class SessionSelectedSyncAdapter implements SyncPort {
  public constructor(private readonly session: SyncSessionService) {}

  public mode(): Promise<SyncMode> {
    return this.session.mode();
  }

  public async status(): Promise<SyncPortStatus> {
    return { ...(await this.session.facts()), played: null };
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
}
