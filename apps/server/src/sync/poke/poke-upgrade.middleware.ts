import { Injectable, type NestMiddleware } from "@nestjs/common";
import { LoggingService } from "@repo/core/modules/logging/logging.service";
import type { NextFunction, Request, Response } from "express";

import { POKE_ROUTE } from "~/sync/poke/poke.gateway";

const UPGRADE_REQUIRED = 426;

@Injectable()
export class PokeUpgradeMiddleware implements NestMiddleware {
  public constructor(private readonly logger: LoggingService) {}

  public use(request: Request, response: Response, next: NextFunction): void {
    if (request.path !== POKE_ROUTE) {
      next();
      return;
    }
    this.logger.warn(
      "a poke request reached the server without its WebSocket upgrade: a proxy in front of the server may not pass WebSocket upgrades",
    );
    response
      .status(UPGRADE_REQUIRED)
      .setHeader("Upgrade", "websocket")
      .setHeader("Connection", "Upgrade")
      .end();
  }
}
