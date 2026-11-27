import type { TableColumns } from "@repo/db/table-columns/table-columns";
import type { ColumnType } from "kysely";

export interface AuthUserTable {
  id: string;
  name: string;
  email: string;
  email_verified: boolean;
  image: string | null;
  created_at: ColumnType<Date, Date | undefined, Date>;
  updated_at: ColumnType<Date, Date | undefined, Date>;
  role: string | null;
  banned: boolean | null;
  ban_reason: string | null;
  ban_expires: Date | null;
  credential_version: ColumnType<number, number | undefined, number>;
}

export const AUTH_USER_COLUMNS = {
  id: { kind: "text", nullable: false, optional: false },
  name: { kind: "text", nullable: false, optional: false },
  email: { kind: "text", nullable: false, optional: false },
  email_verified: { kind: "boolean", nullable: false, optional: false },
  image: { kind: "text", nullable: true, optional: true },
  created_at: { kind: "timestamp", nullable: false, optional: true },
  updated_at: { kind: "timestamp", nullable: false, optional: true },
  role: { kind: "text", nullable: true, optional: true },
  banned: { kind: "boolean", nullable: true, optional: true },
  ban_reason: { kind: "text", nullable: true, optional: true },
  ban_expires: { kind: "timestamp", nullable: true, optional: true },
  credential_version: { kind: "number", nullable: false, optional: true },
} as const satisfies TableColumns<AuthUserTable>;
