import type {
  SystemPort,
  SystemProcess,
} from "@repo/core/modules/system/adapters/system/system.port";

export class FakeSystemAdapter implements SystemPort {
  public elapsed = 42;

  public constructor(
    private readonly process: SystemProcess = {
      pid: 4242,
      platform: "fake",
      startedAt: "2026-01-01T00:00:00.000Z",
    },
  ) {}

  public describeProcess(): SystemProcess {
    return this.process;
  }

  public elapsedMs(): number {
    return this.elapsed;
  }
}
