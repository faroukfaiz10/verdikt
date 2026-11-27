import type { TableColumns } from "@repo/db/table-columns/table-columns";
import type { ColumnType } from "kysely";

export interface AuthVerificationTable {
  id: string;
  identifier: string;
  value: string;
  expires_at: Date;
  created_at: ColumnType<Date, Date | undefined, Date>;
  updated_at: ColumnType<Date, Date | undefined, Date>;
}

export const AUTH_VERIFICATION_COLUMNS = {
  id: { kind: "text", nullable: false, optional: false },
  identifier: { kind: "text", nullable: false, optional: false },
  value: { kind: "text", nullable: false, optional: false },
  expires_at: { kind: "timestamp", nullable: false, optional: false },
  created_at: { kind: "timestamp", nullable: false, optional: true },
  updated_at: { kind: "timestamp", nullable: false, optional: true },
} as const satisfies TableColumns<AuthVerificationTable>;
