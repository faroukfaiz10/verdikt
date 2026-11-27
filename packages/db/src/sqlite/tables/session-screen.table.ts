import type { TableColumns } from "@repo/db/table-columns/table-columns";

export interface SessionScreenTable {
  session_id: string;
  task_id: string;
  screen: string;
  created_at: Date;
  updated_at: Date;
}

export const SESSION_SCREEN_COLUMNS = {
  session_id: { kind: "text", nullable: false, optional: false },
  task_id: { kind: "text", nullable: false, optional: false },
  screen: { kind: "text", nullable: false, optional: false },
  created_at: { kind: "timestamp", nullable: false, optional: false },
  updated_at: { kind: "timestamp", nullable: false, optional: false },
} as const satisfies TableColumns<SessionScreenTable>;
