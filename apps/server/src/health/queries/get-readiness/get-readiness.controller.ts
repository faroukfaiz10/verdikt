import { Controller, Get, Header, HttpStatus, Res } from "@nestjs/common";
import { QueryBus } from "@nestjs/cqrs";
import {
  type GetHealthResponseDto,
  HEALTH_STATUS,
} from "@repo/core/modules/health/queries/get-health/get-health.response.dto";
import { RETRY_AFTER_SECONDS } from "@repo/server-contract/errors";
import type { Response } from "express";

import { Access } from "~/access/access.decorator";
import { routes } from "~/app.routes";
import { GetReadinessQuery } from "~/health/queries/get-readiness/get-readiness.query";

@Controller()
export class GetReadinessController {
  public constructor(private readonly queryBus: QueryBus) {}

  @Get(routes.ready)
  @Access("public")
  @Header("Cache-Control", "no-store")
  public async execute(
    @Res({ passthrough: true }) response: Response,
  ): Promise<GetHealthResponseDto> {
    const readiness = await this.queryBus.execute(new GetReadinessQuery());

    if (readiness.status !== HEALTH_STATUS.UP) {
      response.status(HttpStatus.SERVICE_UNAVAILABLE);
      response.setHeader("Retry-After", String(RETRY_AFTER_SECONDS));
    }

    return readiness;
  }
}
