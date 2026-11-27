import { Controller, Get, NotFoundException, Param, Res } from "@nestjs/common";
import { QueryBus } from "@nestjs/cqrs";
import type { Response } from "express";

import { Access } from "~/access/access.decorator";
import { routes } from "~/app.routes";
import { GetDocumentPageQuery } from "~/link-page/queries/get-document-page/get-document-page.query";
import { LinkPageResponse } from "~/link-page/queries/get-link-page/link-page.response";

@Controller()
export class GetDocumentPageController {
  readonly #page = new LinkPageResponse();

  public constructor(private readonly queryBus: QueryBus) {}

  @Get(routes.document)
  @Access("public")
  public async execute(
    @Param("taskId") taskId: string,
    @Param("path") segments: string[],
    @Res({ passthrough: true }) response: Response,
  ): Promise<string> {
    return this.#page.send(
      await this.queryBus.execute(
        new GetDocumentPageQuery({ taskId, path: this.#pathOf(segments) }),
      ),
      response,
    );
  }

  #pathOf(decodedSegments: readonly string[]): string {
    if (decodedSegments.some((segment) => segment.includes("/"))) {
      throw new NotFoundException();
    }
    return decodedSegments.join("/");
  }
}
