import type { AuthSessionTable } from "@repo/db/postgres/tables/auth-session.table";
import type { Selectable } from "kysely";

import { DeviceEntity } from "~/accounts/domain/device/device.entity";

export type DeviceRow = Pick<
  Selectable<AuthSessionTable>,
  "id" | "user_id" | "device_name" | "app_version" | "created_at" | "updated_at"
>;

export class DeviceMapper {
  public toDomain(row: DeviceRow): DeviceEntity {
    return new DeviceEntity({
      id: row.id,
      props: {
        memberId: row.user_id,
        name: row.device_name,
        appVersion: row.app_version,
      },
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    });
  }
}
