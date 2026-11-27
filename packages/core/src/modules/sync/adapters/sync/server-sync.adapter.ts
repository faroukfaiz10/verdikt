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

export class ServerSyncAdapter implements SyncPort {
  public constructor(private readonly session: SyncSessionService) {}

  public mode(): Promise<SyncMode> {
    return Promise.resolve("organisation");
  }

  public async status(): Promise<SyncPortStatus> {
    return { ...(await this.session.facts()), played: null };
  }

  public organisation(): Promise<SyncSnapshot> {
    return this.session.organisationSnapshot();
  }

  public push({ batch }: SyncPushInput): Promise<SyncAnswer<SyncPushed>> {
    return this.session.pushToServer(batch);
  }

  public pull({ window }: SyncPullInput): Promise<SyncAnswer<PullResult>> {
    return this.session.pullFromServer(window);
  }

  public watch(listener: PokeListener): PokeWatch {
    return this.session.watch(listener);
  }

  public putDocument({
    upload,
  }: SyncDocumentPutInput): Promise<SyncAnswer<boolean>> {
    return this.session.putDocumentToServer(upload);
  }

  public documents({
    taskId,
  }: SyncDocumentsInput): Promise<SyncAnswer<ServerDocument[]>> {
    return this.session.documentsFromServer(taskId);
  }

  public readDocument({
    id,
  }: SyncDocumentReadInput): Promise<SyncAnswer<DocumentContent | null>> {
    return this.session.readDocumentFromServer(id);
  }
}
