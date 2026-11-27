import { Controller, Get, Param, Res } from "@nestjs/common";
import { QueryBus } from "@nestjs/cqrs";
import type { Response } from "express";

import { Access } from "~/access/access.decorator";
import { routes } from "~/app.routes";
import { GetLinkPageQuery } from "~/link-page/queries/get-link-page/get-link-page.query";
import { LinkPageResponse } from "~/link-page/queries/get-link-page/link-page.response";

@Controller()
export class GetInvitePageController {
  readonly #page = new LinkPageResponse();

  public constructor(private readonly queryBus: QueryBus) {}

  @Get(routes.invite)
  @Access("public")
  public async execute(
    @Param("token") token: string,
    @Res({ passthrough: true }) response: Response,
  ): Promise<string> {
    return this.#page.send(
      await this.queryBus.execute(
        new GetLinkPageQuery({ kind: "invite", token }),
      ),
      response,
    );
  }
}
