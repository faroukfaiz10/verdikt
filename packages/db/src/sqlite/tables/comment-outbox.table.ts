import type { TableColumns } from "@repo/db/table-columns/table-columns";

export const COMMENT_OUTBOX_KINDS = ["thread", "comment"] as const;

export type CommentOutboxKind = (typeof COMMENT_OUTBOX_KINDS)[number];

export interface CommentOutboxTable {
  org_id: string;
  kind: CommentOutboxKind;
  row_id: string;
  revision: number;
}

export const COMMENT_OUTBOX_COLUMNS = {
  org_id: { kind: "text", nullable: false, optional: false },
  kind: { kind: "text", nullable: false, optional: false },
  row_id: { kind: "text", nullable: false, optional: false },
  revision: { kind: "number", nullable: false, optional: false },
} as const satisfies TableColumns<CommentOutboxTable>;
