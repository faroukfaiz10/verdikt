import type { Device } from "@repo/sdk";

export function deviceName(device: Device): string {
  return device.name ?? "Unnamed device";
}
