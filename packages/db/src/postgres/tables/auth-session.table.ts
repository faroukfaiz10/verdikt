import type { TableColumns } from "@repo/db/table-columns/table-columns";
import type { ColumnType } from "kysely";

export interface AuthSessionTable {
  id: string;
  token: string;
  expires_at: Date;
  created_at: ColumnType<Date, Date | undefined, Date>;
  updated_at: ColumnType<Date, Date | undefined, Date>;
  ip_address: string | null;
  user_agent: string | null;
  user_id: string;
  impersonated_by: string | null;
  device_name: string | null;
  app_version: string | null;
  credential_version: ColumnType<number, number | undefined, number>;
}

export const AUTH_SESSION_COLUMNS = {
  id: { kind: "text", nullable: false, optional: false },
  token: { kind: "text", nullable: false, optional: false },
  expires_at: { kind: "timestamp", nullable: false, optional: false },
  created_at: { kind: "timestamp", nullable: false, optional: true },
  updated_at: { kind: "timestamp", nullable: false, optional: true },
  ip_address: { kind: "text", nullable: true, optional: true },
  user_agent: { kind: "text", nullable: true, optional: true },
  user_id: { kind: "text", nullable: false, optional: false },
  impersonated_by: { kind: "text", nullable: true, optional: true },
  device_name: { kind: "text", nullable: true, optional: true },
  app_version: { kind: "text", nullable: true, optional: true },
  credential_version: { kind: "number", nullable: false, optional: true },
} as const satisfies TableColumns<AuthSessionTable>;
