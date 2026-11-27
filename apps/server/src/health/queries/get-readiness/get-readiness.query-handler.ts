import { Injectable } from "@nestjs/common";
import { type IQueryHandler, QueryBus, QueryHandler } from "@nestjs/cqrs";
import { GetHealthQuery } from "@repo/core/modules/health/queries/get-health/get-health.query";
import {
  type GetHealthResponseDto,
  HEALTH_STATUS,
} from "@repo/core/modules/health/queries/get-health/get-health.response.dto";

import { GetReadinessQuery } from "~/health/queries/get-readiness/get-readiness.query";
import { StartupService } from "~/startup/startup.service";

@QueryHandler(GetReadinessQuery)
@Injectable()
export class GetReadinessQueryHandler implements IQueryHandler<GetReadinessQuery> {
  public constructor(
    private readonly queryBus: QueryBus,
    private readonly startup: StartupService,
  ) {}

  public async execute(
    _query: GetReadinessQuery,
  ): Promise<GetHealthResponseDto> {
    const health = await this.queryBus.execute(new GetHealthQuery());
    if (this.startup.isComplete()) {
      return health;
    }
    return { status: HEALTH_STATUS.DOWN, checks: health.checks };
  }
}
