import type { Devices } from "@repo/server-contract/devices.contract";

import type { Viewer } from "~/access/viewer";
import { SignOutDeviceCommand } from "~/accounts/commands/sign-out-device/sign-out-device.command";
import { ListDevicesQuery } from "~/accounts/queries/list-devices/list-devices.query";
import type { ListDevicesResponseDto } from "~/accounts/queries/list-devices/list-devices.response.dto";

export function toListDevicesQuery(viewer: Viewer): ListDevicesQuery {
  return new ListDevicesQuery({
    memberId: viewer.memberId,
    sessionId: viewer.sessionId,
  });
}

export function toDevices(listed: ListDevicesResponseDto): Devices {
  return {
    devices: listed.devices.map((device) => ({
      id: device.id,
      name: device.name,
      appVersion: device.appVersion,
      signedInAt: device.signedInAt.toISOString(),
      lastActiveAt: device.lastActiveAt.toISOString(),
      current: device.current,
    })),
  };
}

export function toSignOutDeviceCommand(
  input: { deviceId: string },
  viewer: Viewer,
): SignOutDeviceCommand {
  return new SignOutDeviceCommand({
    memberId: viewer.memberId,
    deviceId: input.deviceId,
  });
}

export function toSignedOut(): Record<string, never> {
  return {};
}
