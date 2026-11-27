import type { TableColumns } from "@repo/db/table-columns/table-columns";

export interface PortRangeTable {
  task_id: string;
  base: number;
  created_at: Date;
  updated_at: Date;
}

export const PORT_RANGE_COLUMNS = {
  task_id: { kind: "text", nullable: false, optional: false },
  base: { kind: "number", nullable: false, optional: false },
  created_at: { kind: "timestamp", nullable: false, optional: false },
  updated_at: { kind: "timestamp", nullable: false, optional: false },
} as const satisfies TableColumns<PortRangeTable>;
