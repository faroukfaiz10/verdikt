import type { SyncStatus } from "@repo/sdk";

export type OrganizationSync = {
  uploading: boolean;
  waiting: number;
  lastSyncedAt: string | null;
};

export const NOT_SYNCING: OrganizationSync = {
  uploading: false,
  waiting: 0,
  lastSyncedAt: null,
};

export function organizationSync(status: SyncStatus): OrganizationSync {
  return {
    uploading: status.state === "uploading",
    waiting:
      status.state === "offline" || status.state === "paused"
        ? status.waiting
        : 0,
    lastSyncedAt: status.state === "offline" ? status.lastSyncedAt : null,
  };
}
