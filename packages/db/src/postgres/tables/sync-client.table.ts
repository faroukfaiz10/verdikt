import type { TableColumns } from "@repo/db/table-columns/table-columns";

export interface SyncClientTable {
  id: string;
  member_id: string;
  last_mutation_id: string;
  created_at: Date;
  updated_at: Date;
}

export const SYNC_CLIENT_COLUMNS = {
  id: { kind: "text", nullable: false, optional: false },
  member_id: { kind: "text", nullable: false, optional: false },
  last_mutation_id: { kind: "text", nullable: false, optional: false },
  created_at: { kind: "timestamp", nullable: false, optional: false },
  updated_at: { kind: "timestamp", nullable: false, optional: false },
} as const satisfies TableColumns<SyncClientTable>;
