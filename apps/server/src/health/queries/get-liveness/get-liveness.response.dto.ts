import type { FirstAdminState } from "~/accounts/first-admin.service";

export const MIGRATIONS_STATE = {
  PENDING: "pending",
  UP: "up",
} as const;

type MigrationsState = (typeof MIGRATIONS_STATE)[keyof typeof MIGRATIONS_STATE];

export interface GetLivenessResponseDto {
  status: "up";
  migrations: MigrationsState;
  firstAdmin: FirstAdminState | null;
}
