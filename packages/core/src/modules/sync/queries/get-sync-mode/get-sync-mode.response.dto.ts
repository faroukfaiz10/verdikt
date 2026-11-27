import type { SyncMode } from "@repo/core/modules/sync/services/sync-session/sync-session.types";

export interface GetSyncModeResponseDto {
  mode: SyncMode;
}
