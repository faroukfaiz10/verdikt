import type { SyncRow } from "@repo/core/libs/sync/sync-outbox";
import type {
  PushedMutation,
  SyncMutationName,
} from "@repo/core/modules/server/adapters/server-api/server-api.port";

export interface Carried {
  rows: readonly SyncRow[];
  refused: number;
}

export interface PushInput {
  name: SyncMutationName;
  rows: readonly SyncRow[];
  realign?: boolean;
}

export interface Pushed {
  lastMutationId: number;
  outcomes: readonly PushedMutation["outcome"][];
  applied: boolean;
  reached: number;
}
