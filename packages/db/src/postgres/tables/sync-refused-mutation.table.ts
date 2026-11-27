import type { TableColumns } from "@repo/db/table-columns/table-columns";

export interface SyncRefusedMutationTable {
  client_id: string;
  mutation_id: string;
  code: string;
  refused_at: Date;
}

export const SYNC_REFUSED_MUTATION_COLUMNS = {
  client_id: { kind: "text", nullable: false, optional: false },
  mutation_id: { kind: "text", nullable: false, optional: false },
  code: { kind: "text", nullable: false, optional: false },
  refused_at: { kind: "timestamp", nullable: false, optional: false },
} as const satisfies TableColumns<SyncRefusedMutationTable>;
