import type {
  AppCompatibility,
  ServerCompatibility,
} from "@repo/core/modules/server/domain/server/server.types";
import { CompatibilityDomainService } from "@repo/core/modules/server/domain/services/compatibility/compatibility.domain-service";
import { describe, expect, it } from "vitest";

const APP: AppCompatibility = {
  release: "0.3.0",
  protocol: 3,
  serverFloor: { protocol: 2, release: "0.2.0" },
};

function server(protocol: number, appFloor: number): ServerCompatibility {
  return {
    release: `0.${String(protocol)}.1`,
    protocol,
    appFloor: { protocol: appFloor, release: `0.${String(appFloor)}.0` },
    features: [],
  };
}

describe("CompatibilityDomainService", () => {
  const compatibility = new CompatibilityDomainService();

  it("finds the app too old when the server's floor is above its protocol", () => {
    expect(compatibility.compare(APP, server(5, 4))).toEqual({
      outdated: "app",
      version: "0.3.0",
      neededVersion: "0.4.0",
    });
  });

  it("finds the server too old when its protocol is below the app's floor", () => {
    expect(compatibility.compare(APP, server(1, 1))).toEqual({
      outdated: "server",
      version: "0.1.1",
      neededVersion: "0.2.0",
    });
  });

  it("finds both sides compatible when each stands exactly at the other's floor", () => {
    expect(compatibility.compare(APP, server(2, 3))).toBeNull();
  });

  it("finds both sides compatible above their floors", () => {
    expect(compatibility.compare(APP, server(4, 1))).toBeNull();
  });

  it("finds two verdicts the same only when every field matches", () => {
    const outdated = {
      outdated: "app",
      version: "0.3.0",
      neededVersion: "0.4.0",
    } as const;

    expect(compatibility.same(null, null)).toBe(true);
    expect(compatibility.same(outdated, null)).toBe(false);
    expect(compatibility.same(null, outdated)).toBe(false);
    expect(compatibility.same(outdated, { ...outdated })).toBe(true);
    expect(
      compatibility.same(outdated, { ...outdated, outdated: "server" }),
    ).toBe(false);
    expect(
      compatibility.same(outdated, { ...outdated, version: "0.3.1" }),
    ).toBe(false);
    expect(
      compatibility.same(outdated, { ...outdated, neededVersion: "0.5.0" }),
    ).toBe(false);
  });
});
