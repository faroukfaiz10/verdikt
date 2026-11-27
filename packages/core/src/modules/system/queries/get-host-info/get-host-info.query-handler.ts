import { Inject, Injectable } from "@nestjs/common";
import { type IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { CoreConfigService } from "@repo/core/modules/config/config.service";
import {
  SYSTEM_PORT,
  type SystemPort,
} from "@repo/core/modules/system/adapters/system/system.port";
import { GetHostInfoQuery } from "@repo/core/modules/system/queries/get-host-info/get-host-info.query";
import type { GetHostInfoResponseDto } from "@repo/core/modules/system/queries/get-host-info/get-host-info.response.dto";
import { SystemService } from "@repo/core/modules/system/system.service";

@QueryHandler(GetHostInfoQuery)
@Injectable()
export class GetHostInfoQueryHandler implements IQueryHandler<GetHostInfoQuery> {
  public constructor(
    private readonly config: CoreConfigService,
    @Inject(SYSTEM_PORT) private readonly system: SystemPort,
    private readonly readiness: SystemService,
  ) {}

  public execute(_query: GetHostInfoQuery): Promise<GetHostInfoResponseDto> {
    const { pid, platform, startedAt } = this.system.describeProcess();
    return Promise.resolve({
      version: this.config.getAppVersion(),
      channel: this.config.getReleaseChannel(),
      platform,
      pid,
      startedAt,
      bootMs: this.readiness.bootMs(),
    });
  }
}
