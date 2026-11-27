import type { TableColumns } from "@repo/db/table-columns/table-columns";
import type { ColumnType } from "kysely";

export interface AuthAccountTable {
  id: string;
  account_id: string;
  provider_id: string;
  user_id: string;
  access_token: string | null;
  refresh_token: string | null;
  id_token: string | null;
  access_token_expires_at: Date | null;
  refresh_token_expires_at: Date | null;
  scope: string | null;
  password: string | null;
  created_at: ColumnType<Date, Date | undefined, Date>;
  updated_at: ColumnType<Date, Date | undefined, Date>;
}

export const AUTH_ACCOUNT_COLUMNS = {
  id: { kind: "text", nullable: false, optional: false },
  account_id: { kind: "text", nullable: false, optional: false },
  provider_id: { kind: "text", nullable: false, optional: false },
  user_id: { kind: "text", nullable: false, optional: false },
  access_token: { kind: "text", nullable: true, optional: true },
  refresh_token: { kind: "text", nullable: true, optional: true },
  id_token: { kind: "text", nullable: true, optional: true },
  access_token_expires_at: {
    kind: "timestamp",
    nullable: true,
    optional: true,
  },
  refresh_token_expires_at: {
    kind: "timestamp",
    nullable: true,
    optional: true,
  },
  scope: { kind: "text", nullable: true, optional: true },
  password: { kind: "text", nullable: true, optional: true },
  created_at: { kind: "timestamp", nullable: false, optional: true },
  updated_at: { kind: "timestamp", nullable: false, optional: true },
} as const satisfies TableColumns<AuthAccountTable>;
