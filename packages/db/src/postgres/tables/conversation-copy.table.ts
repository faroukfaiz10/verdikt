import type { TableColumns } from "@repo/db/table-columns/table-columns";

export interface ConversationCopyTable {
  id: string;
  org_id: string;
  owner: string;
  task_id: string;
  session_id: string;
  conversation_id: string;
  chunks: number;
  raw_bytes: number;
  stored_bytes: number;
  created_at: Date;
  updated_at: Date;
}

export const CONVERSATION_COPY_COLUMNS = {
  id: { kind: "text", nullable: false, optional: false },
  org_id: { kind: "text", nullable: false, optional: false },
  owner: { kind: "text", nullable: false, optional: false },
  task_id: { kind: "text", nullable: false, optional: false },
  session_id: { kind: "text", nullable: false, optional: false },
  conversation_id: { kind: "text", nullable: false, optional: false },
  chunks: { kind: "number", nullable: false, optional: false },
  raw_bytes: { kind: "number", nullable: false, optional: false },
  stored_bytes: { kind: "number", nullable: false, optional: false },
  created_at: { kind: "timestamp", nullable: false, optional: false },
  updated_at: { kind: "timestamp", nullable: false, optional: false },
} as const satisfies TableColumns<ConversationCopyTable>;
