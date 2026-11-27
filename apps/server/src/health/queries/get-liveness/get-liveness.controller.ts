import { Controller, Get, Header } from "@nestjs/common";
import { QueryBus } from "@nestjs/cqrs";

import { Access } from "~/access/access.decorator";
import { routes } from "~/app.routes";
import { GetLivenessQuery } from "~/health/queries/get-liveness/get-liveness.query";
import type { GetLivenessResponseDto } from "~/health/queries/get-liveness/get-liveness.response.dto";

@Controller()
export class GetLivenessController {
  public constructor(private readonly queryBus: QueryBus) {}

  @Get(routes.health)
  @Access("public")
  @Header("Cache-Control", "no-store")
  public execute(): Promise<GetLivenessResponseDto> {
    return this.queryBus.execute(new GetLivenessQuery());
  }
}
