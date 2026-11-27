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

export class NoServerSyncAdapter implements SyncPort {
  public constructor(private readonly session: SyncSessionService) {}

  public mode(): Promise<SyncMode> {
    return Promise.resolve("solo");
  }

  public async status(): Promise<SyncPortStatus> {
    return { ...(await this.session.facts()), played: null };
  }

  public organisation(): Promise<SyncSnapshot> {
    return this.session.soloSnapshot();
  }

  public push({ batch }: SyncPushInput): Promise<SyncAnswer<SyncPushed>> {
    return this.session.pushSolo(batch);
  }

  public pull({ window }: SyncPullInput): Promise<SyncAnswer<PullResult>> {
    return this.session.pullSolo(window);
  }

  public watch(_listener: PokeListener): PokeWatch {
    return { close: () => undefined };
  }

  public putDocument(
    _input: SyncDocumentPutInput,
  ): Promise<SyncAnswer<boolean>> {
    return this.session.putDocumentSolo();
  }

  public documents(
    _input: SyncDocumentsInput,
  ): Promise<SyncAnswer<ServerDocument[]>> {
    return this.session.documentsSolo();
  }

  public readDocument(
    _input: SyncDocumentReadInput,
  ): Promise<SyncAnswer<DocumentContent | null>> {
    return this.session.readDocumentSolo();
  }
}
