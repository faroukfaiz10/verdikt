import type { ReleaseChannel as HostReleaseChannel } from "@repo/host/host-protocol";
import { toHostInfo } from "@repo/host/rpc/mappers/system.mapper";
import type { ReleaseChannel } from "@repo/sdk";
import { expect, expectTypeOf, it } from "vitest";

it("names the same release channels in the contract as in the host's environment", () => {
  expectTypeOf<ReleaseChannel>().toEqualTypeOf<HostReleaseChannel>();
});

it("passes the release channel the host was started for to the page", () => {
  expect(
    toHostInfo({
      version: "1.2.3",
      channel: "beta",
      platform: "darwin",
      pid: 4242,
      startedAt: "2026-01-01T00:00:00.000Z",
      bootMs: null,
    }).channel,
  ).toBe("beta");
});
