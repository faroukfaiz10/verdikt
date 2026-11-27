export const DEVICE_NAME_PORT = Symbol("DEVICE_NAME_PORT");

export interface DeviceNamePort {
  read(): Promise<string>;
}
