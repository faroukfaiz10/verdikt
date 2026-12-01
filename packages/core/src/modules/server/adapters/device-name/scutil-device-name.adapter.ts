import { hostname } from "node:os";

import type { LoggerPort } from "@repo/core/modules/logging/adapters/logger/logger.port";
import type { ProcessService } from "@repo/core/modules/process/process.service";
import type { DeviceNamePort } from "@repo/core/modules/server/adapters/device-name/device-name.port";

const SCUTIL = "/usr/sbin/scutil";
const READ_TIMEOUT_MS = 1000;

export interface ScutilDeviceNameOptions {
  processes: Pick<ProcessService, "readOutput">;
  logger: Pick<LoggerPort, "warn">;
  hostname?: () => string;
  platform?: NodeJS.Platform;
}

export class ScutilDeviceNameAdapter implements DeviceNamePort {
  public constructor(private readonly options: ScutilDeviceNameOptions) {}

  public async read(): Promise<string> {
    return (await this.readDeviceName()) ?? this.fallback();
  }

  private async readDeviceName(): Promise<string | null> {
    if ((this.options.platform ?? process.platform) !== "darwin") {
      return null;
    }
    try {
      const { exit, output } = await this.options.processes.readOutput({
        owner: { kind: "server", id: "device-name" },
        command: SCUTIL,
        args: ["--get", "ComputerName"],
        cwd: "/",
        timeoutMs: READ_TIMEOUT_MS,
      });
      const name = output.trim();
      if (exit.code === 0 && name !== "") {
        return name;
      }
      this.options.logger.warn("the device name could not be read", {
        code: exit.code,
        signal: exit.signal,
      });
      return null;
    } catch (error) {
      this.options.logger.warn("the device name could not be read", {
        err: error,
      });
      return null;
    }
  }

  private fallback(): string {
    return (this.options.hostname ?? hostname)().replace(/\.local$/u, "");
  }
}
