import type { WriteIdentity } from "@repo/core/modules/preference/preference.service";
import type {
  DocumentContent,
  DocumentUpload,
  PokeListener,
  PokeWatch,
  PullResult,
  PullWindow,
  PushBatch,
  PushedMutation,
  ServerDocument,
} from "@repo/core/modules/server/adapters/server-api/server-api.port";
import type {
  SyncFacts,
  SyncLinkFacts,
  SyncProgress,
} from "@repo/core/modules/sync/domain/sync-status/sync-status.types";

export const SYNC_PORT = Symbol("SYNC_PORT");

export type SyncMode = "solo" | "organisation";

export type SyncSnapshot =
  | { mode: "solo"; identity: WriteIdentity }
  | { mode: "organisation"; identity: WriteIdentity | null };

export interface SyncPushInput {
  identity: WriteIdentity;
  batch: PushBatch;
}

export interface SyncPullInput {
  identity: WriteIdentity;
  window: PullWindow;
}

export interface SyncDocumentPutInput {
  identity: WriteIdentity;
  upload: DocumentUpload;
}

export interface SyncDocumentsInput {
  identity: WriteIdentity;
  taskId: string;
}

export interface SyncDocumentReadInput {
  identity: WriteIdentity;
  id: string;
}

export type SyncPushed = {
  lastMutationId: number;
  results: readonly PushedMutation[];
};

export type SyncAnswer<Value> =
  | { ok: true; value: Value }
  | { ok: false; failure: "unreachable" | "busy" | "unauthorized" | "detached" }
  | { ok: false; failure: "out-of-order"; lastMutationId: number };

export type SyncFailure = Exclude<SyncAnswer<never>, { ok: true }>;

export type SyncPortStatus = SyncLinkFacts & { played: SyncProgress | null };

export type {
  DocumentContent,
  DocumentUpload,
  PokeListener,
  PokeWatch,
  PullResult,
  PullWindow,
  PushBatch,
  ServerDocument,
  SyncFacts,
};

export interface SyncPort {
  mode(): Promise<SyncMode>;
  status(): Promise<SyncPortStatus>;
  organisation(): Promise<SyncSnapshot>;
  push(input: SyncPushInput): Promise<SyncAnswer<SyncPushed>>;
  pull(input: SyncPullInput): Promise<SyncAnswer<PullResult>>;
  watch(listener: PokeListener): PokeWatch;
  putDocument(input: SyncDocumentPutInput): Promise<SyncAnswer<boolean>>;
  documents(input: SyncDocumentsInput): Promise<SyncAnswer<ServerDocument[]>>;
  readDocument(
    input: SyncDocumentReadInput,
  ): Promise<SyncAnswer<DocumentContent | null>>;
}
