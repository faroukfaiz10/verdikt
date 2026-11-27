interface DeviceResponseDto {
  id: string;
  name: string | null;
  appVersion: string | null;
  signedInAt: Date;
  lastActiveAt: Date;
  current: boolean;
}

export interface ListDevicesResponseDto {
  devices: DeviceResponseDto[];
}
