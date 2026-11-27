import type { TableColumns } from "@repo/db/table-columns/table-columns";

export interface SyncCounterTable {
  org_id: string;
  sync_seq: string;
}

export const SYNC_COUNTER_COLUMNS = {
  org_id: { kind: "text", nullable: false, optional: false },
  sync_seq: { kind: "text", nullable: false, optional: false },
} as const satisfies TableColumns<SyncCounterTable>;
