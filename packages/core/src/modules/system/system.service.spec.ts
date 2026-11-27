import { FakeSystemAdapter } from "@repo/core/modules/system/adapters/system/fake-system.adapter";
import { SystemService } from "@repo/core/modules/system/system.service";
import { describe, expect, it } from "vitest";

describe("SystemService", () => {
  it("has no boot time until the host is ready", () => {
    const service = new SystemService(new FakeSystemAdapter());

    expect(service.bootMs()).toBeNull();
  });

  it("keeps the first boot time when the clock has moved", () => {
    const system = new FakeSystemAdapter();
    const service = new SystemService(system);
    system.elapsed = 10;
    service.markReady();

    system.elapsed = 99;

    expect(service.markReady()).toBe(10);
    expect(service.bootMs()).toBe(10);
  });
});
