import type { IncomingMessage, ServerResponse } from "node:http";

import { Injectable, type NestMiddleware } from "@nestjs/common";

import { ServerRpcHandler } from "~/rpc/server.handler";

@Injectable()
export class RpcMiddleware implements NestMiddleware {
  public constructor(private readonly handler: ServerRpcHandler) {}

  public use(
    request: IncomingMessage,
    response: ServerResponse,
    next: (error?: unknown) => void,
  ): void {
    void this.serve(request, response, next);
  }

  private async serve(
    request: IncomingMessage,
    response: ServerResponse,
    next: (error?: unknown) => void,
  ): Promise<void> {
    try {
      if (!(await this.handler.handle(request, response))) {
        next();
      }
    } catch (error) {
      next(error);
    }
  }
}
