import type { TableColumns } from "@repo/db/table-columns/table-columns";

export interface ConversationUploadTable {
  id: string;
  org_id: string;
  owner: string;
  conversation_id: string;
  session_id: string;
  task_id: string;
  file: string;
  copy_id: string;
  offset: number;
  next_seq: number;
  pending_end: number | null;
  tail_start: number;
  tail_hash: string | null;
  state: string;
  refusal: string | null;
  created_at: Date;
  updated_at: Date;
}

export const CONVERSATION_UPLOAD_COLUMNS = {
  id: { kind: "text", nullable: false, optional: false },
  org_id: { kind: "text", nullable: false, optional: false },
  owner: { kind: "text", nullable: false, optional: false },
  conversation_id: { kind: "text", nullable: false, optional: false },
  session_id: { kind: "text", nullable: false, optional: false },
  task_id: { kind: "text", nullable: false, optional: false },
  file: { kind: "text", nullable: false, optional: false },
  copy_id: { kind: "text", nullable: false, optional: false },
  offset: { kind: "number", nullable: false, optional: false },
  next_seq: { kind: "number", nullable: false, optional: false },
  pending_end: { kind: "number", nullable: true, optional: true },
  tail_start: { kind: "number", nullable: false, optional: false },
  tail_hash: { kind: "text", nullable: true, optional: true },
  state: { kind: "text", nullable: false, optional: false },
  refusal: { kind: "text", nullable: true, optional: true },
  created_at: { kind: "timestamp", nullable: false, optional: false },
  updated_at: { kind: "timestamp", nullable: false, optional: false },
} as const satisfies TableColumns<ConversationUploadTable>;
