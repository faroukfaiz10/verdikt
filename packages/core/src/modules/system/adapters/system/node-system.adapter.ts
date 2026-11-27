import type {
  SystemPort,
  SystemProcess,
} from "@repo/core/modules/system/adapters/system/system.port";

export class NodeSystemAdapter implements SystemPort {
  public describeProcess(): SystemProcess {
    return {
      pid: process.pid,
      platform: process.platform,
      startedAt: new Date(Math.round(performance.timeOrigin)).toISOString(),
    };
  }

  public elapsedMs(): number {
    return Math.round(performance.now() * 10) / 10;
  }
}
