import type { TableColumns } from "@repo/db/table-columns/table-columns";

export interface PreferenceTable {
  name: string;
  value: string;
  created_at: Date;
  updated_at: Date;
}

export const PREFERENCE_COLUMNS = {
  name: { kind: "text", nullable: false, optional: false },
  value: { kind: "text", nullable: false, optional: false },
  created_at: { kind: "timestamp", nullable: false, optional: false },
  updated_at: { kind: "timestamp", nullable: false, optional: false },
} as const satisfies TableColumns<PreferenceTable>;
