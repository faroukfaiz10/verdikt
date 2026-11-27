import type { TableColumns } from "@repo/db/table-columns/table-columns";

export interface ServerSettingTable {
  name: string;
  value: string;
  created_at: Date;
}

export const SERVER_SETTING_COLUMNS = {
  name: { kind: "text", nullable: false, optional: false },
  value: { kind: "text", nullable: false, optional: false },
  created_at: { kind: "timestamp", nullable: false, optional: false },
} as const satisfies TableColumns<ServerSettingTable>;
