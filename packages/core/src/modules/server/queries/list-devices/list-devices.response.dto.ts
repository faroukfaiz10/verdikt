import type { Device } from "@repo/core/modules/server/adapters/server-api/server-api.port";

export interface ListDevicesResponseDto {
  devices: Device[];
}
