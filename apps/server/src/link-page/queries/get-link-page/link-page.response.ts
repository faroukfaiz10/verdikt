import { NotFoundException } from "@nestjs/common";
import type { Response } from "express";

import type { GetLinkPageResponseDto } from "~/link-page/queries/get-link-page/get-link-page.response.dto";

const LINK_PAGE_HEADERS = {
  "Referrer-Policy": "no-referrer",
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex",
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
} as const;

export class LinkPageResponse {
  public send(page: GetLinkPageResponseDto | null, response: Response): string {
    if (page === null) {
      throw new NotFoundException();
    }
    for (const [name, value] of Object.entries(LINK_PAGE_HEADERS)) {
      response.setHeader(name, value);
    }
    response.setHeader("Content-Security-Policy", page.contentSecurityPolicy);
    response.type("html");
    return page.html;
  }
}
