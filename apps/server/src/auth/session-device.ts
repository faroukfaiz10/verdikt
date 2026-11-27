import {
  APP_VERSION_HEADER,
  APP_VERSION_MAX_LENGTH,
  DEVICE_NAME_HEADER,
  DEVICE_NAME_MAX_LENGTH,
} from "@repo/server-contract/sign-in";

export interface SessionDevice {
  deviceName: string | null;
  appVersion: string | null;
}

export class SessionDevices {
  public fromHeaders(headers: Headers | null): SessionDevice {
    return this.fromInput({
      deviceName: this.decoded(headers?.get(DEVICE_NAME_HEADER) ?? null),
      appVersion: headers?.get(APP_VERSION_HEADER) ?? null,
    });
  }

  public fromInput(input: {
    deviceName: string | null;
    appVersion: string | null;
  }): SessionDevice {
    return {
      deviceName: this.label(input.deviceName, DEVICE_NAME_MAX_LENGTH),
      appVersion: this.label(input.appVersion, APP_VERSION_MAX_LENGTH),
    };
  }

  private decoded(raw: string | null): string | null {
    if (raw === null) {
      return null;
    }
    try {
      return decodeURIComponent(raw);
    } catch {
      return raw;
    }
  }

  private label(raw: string | null, maxLength: number): string | null {
    const label = raw?.trim().slice(0, maxLength) ?? "";
    return label === "" ? null : label;
  }
}
