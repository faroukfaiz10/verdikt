import { Inject, Injectable } from "@nestjs/common";
import {
  SYSTEM_PORT,
  type SystemPort,
} from "@repo/core/modules/system/adapters/system/system.port";

@Injectable()
export class SystemService {
  private readyAfterMs: number | null = null;

  public constructor(
    @Inject(SYSTEM_PORT) private readonly system: SystemPort,
  ) {}

  public markReady(): number {
    this.readyAfterMs ??= this.system.elapsedMs();
    return this.readyAfterMs;
  }

  public bootMs(): number | null {
    return this.readyAfterMs;
  }
}
