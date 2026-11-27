import {
  APP_VERSION_HEADER,
  DEVICE_NAME_HEADER,
} from "@repo/server-contract/sign-in";
import { describe, expect, it } from "vitest";

import { SessionDevices } from "~/auth/session-device";

describe("SessionDevices", () => {
  const devices = new SessionDevices();

  it("reads the percent-encoded device name and the app version of a sign-in", () => {
    const headers = new Headers({
      [DEVICE_NAME_HEADER]: encodeURIComponent("MacBook Pro 14″"),
      [APP_VERSION_HEADER]: "0.1.1",
    });

    expect(devices.fromHeaders(headers)).toEqual({
      deviceName: "MacBook Pro 14″",
      appVersion: "0.1.1",
    });
  });

  it("keeps a device name that is not percent-encoded as it came", () => {
    const headers = new Headers({ [DEVICE_NAME_HEADER]: "100% Mac" });

    expect(devices.fromHeaders(headers).deviceName).toBe("100% Mac");
  });

  it("names no device when a sign-in sends none", () => {
    expect(devices.fromHeaders(new Headers())).toEqual({
      deviceName: null,
      appVersion: null,
    });
    expect(devices.fromHeaders(null)).toEqual({
      deviceName: null,
      appVersion: null,
    });
  });

  it("trims and cuts a device the same way, whether it signs in or accepts a link", () => {
    const longName = ` ${"M".repeat(250)} `;
    const longVersion = "9".repeat(80);
    const fromHeaders = devices.fromHeaders(
      new Headers({
        [DEVICE_NAME_HEADER]: encodeURIComponent(longName),
        [APP_VERSION_HEADER]: longVersion,
      }),
    );

    const fromInput = devices.fromInput({
      deviceName: longName,
      appVersion: longVersion,
    });

    expect(fromInput).toEqual({
      deviceName: "M".repeat(200),
      appVersion: "9".repeat(64),
    });
    expect(fromHeaders).toEqual(fromInput);
  });

  it("names no device when its name is only blanks", () => {
    expect(
      devices.fromInput({ deviceName: "   ", appVersion: "0.1.0" }).deviceName,
    ).toBeNull();
  });
});
