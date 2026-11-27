import type { SessionStatus } from "@repo/db/sqlite/tables/session.table";
import type { TableColumns } from "@repo/db/table-columns/table-columns";

export interface SessionEventTable {
  id: string;
  session_id: string;
  conversation_id: string | null;
  n: number;
  event: string;
  status: SessionStatus;
  payload_json: string;
  payload_bytes: number;
  created_at: Date;
  updated_at: Date;
}

export const SESSION_EVENT_COLUMNS = {
  id: { kind: "text", nullable: false, optional: false },
  session_id: { kind: "text", nullable: false, optional: false },
  conversation_id: { kind: "text", nullable: true, optional: true },
  n: { kind: "number", nullable: false, optional: false },
  event: { kind: "text", nullable: false, optional: false },
  status: { kind: "text", nullable: false, optional: false },
  payload_json: { kind: "text", nullable: false, optional: false },
  payload_bytes: { kind: "number", nullable: false, optional: false },
  created_at: { kind: "timestamp", nullable: false, optional: false },
  updated_at: { kind: "timestamp", nullable: false, optional: false },
} as const satisfies TableColumns<SessionEventTable>;
