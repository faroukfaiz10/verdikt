import type { SyncMode } from "@repo/core/modules/sync/adapters/sync/sync.port";

export interface GetSyncModeResponseDto {
  mode: SyncMode;
}
