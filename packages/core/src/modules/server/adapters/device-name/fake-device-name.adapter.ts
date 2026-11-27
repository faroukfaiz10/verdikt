import type { DeviceNamePort } from "@repo/core/modules/server/adapters/device-name/device-name.port";

export class FakeDeviceNameAdapter implements DeviceNamePort {
  public constructor(private readonly name = "MacBook Pro") {}

  public read(): Promise<string> {
    return Promise.resolve(this.name);
  }
}
