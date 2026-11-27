import type { TableColumns } from "@repo/db/table-columns/table-columns";

export interface ConversationChunkTable {
  copy_id: string;
  seq: number;
  start: number;
  raw_size: number;
  stored_size: number;
  hash: string;
  created_at: Date;
}

export const CONVERSATION_CHUNK_COLUMNS = {
  copy_id: { kind: "text", nullable: false, optional: false },
  seq: { kind: "number", nullable: false, optional: false },
  start: { kind: "number", nullable: false, optional: false },
  raw_size: { kind: "number", nullable: false, optional: false },
  stored_size: { kind: "number", nullable: false, optional: false },
  hash: { kind: "text", nullable: false, optional: false },
  created_at: { kind: "timestamp", nullable: false, optional: false },
} as const satisfies TableColumns<ConversationChunkTable>;
