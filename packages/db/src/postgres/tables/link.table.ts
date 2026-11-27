import type { TableColumns } from "@repo/db/table-columns/table-columns";

export interface LinkTable {
  id: string;
  kind: string;
  token_hash: string;
  role: string;
  email: string | null;
  member_id: string | null;
  created_by: string | null;
  created_at: Date;
  expires_at: Date;
  consumed_at: Date | null;
  revoked_at: Date | null;
}

export const LINK_COLUMNS = {
  id: { kind: "text", nullable: false, optional: false },
  kind: { kind: "text", nullable: false, optional: false },
  token_hash: { kind: "text", nullable: false, optional: false },
  role: { kind: "text", nullable: false, optional: false },
  email: { kind: "text", nullable: true, optional: true },
  member_id: { kind: "text", nullable: true, optional: true },
  created_by: { kind: "text", nullable: true, optional: true },
  created_at: { kind: "timestamp", nullable: false, optional: false },
  expires_at: { kind: "timestamp", nullable: false, optional: false },
  consumed_at: { kind: "timestamp", nullable: true, optional: true },
  revoked_at: { kind: "timestamp", nullable: true, optional: true },
} as const satisfies TableColumns<LinkTable>;
