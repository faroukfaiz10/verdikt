import { randomUUID } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";

import { Injectable, type NestMiddleware } from "@nestjs/common";
import { LoggingService } from "@repo/core/modules/logging/logging.service";

import { RequestPath } from "~/http-logging/request-path";

const REQUEST_ID_HEADER = "x-request-id";
const ACCEPTED_REQUEST_ID = /^[A-Za-z0-9._-]{1,128}$/;

@Injectable()
export class HttpLoggerMiddleware implements NestMiddleware {
  public constructor(private readonly logger: LoggingService) {}

  public use(
    request: IncomingMessage,
    response: ServerResponse,
    next: () => void,
  ): void {
    const startedAt = process.hrtime.bigint();
    const incoming = request.headers[REQUEST_ID_HEADER];
    const requestId =
      typeof incoming === "string" && ACCEPTED_REQUEST_ID.test(incoming)
        ? incoming
        : randomUUID();

    response.setHeader(REQUEST_ID_HEADER, requestId);

    response.once("finish", () => {
      const durationMs =
        Number(process.hrtime.bigint() - startedAt) / 1_000_000;
      const fields = {
        requestId,
        method: request.method ?? null,
        path: RequestPath.of(request.url),
        statusCode: response.statusCode,
        durationMs: Math.round(durationMs * 100) / 100,
      };

      if (response.statusCode >= 500) {
        this.logger.error("request failed", fields);
      } else {
        this.logger.info("request completed", fields);
      }
    });

    next();
  }
}
