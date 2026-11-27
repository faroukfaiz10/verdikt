import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
} from "@nestjs/common";
import { HttpAdapterHost } from "@nestjs/core";
import { EXCEPTION_TO_STATUS_MAP } from "@repo/core/libs/exceptions/exception.codes";
import { CoreConfigService } from "@repo/core/modules/config/config.service";
import { LoggingService } from "@repo/core/modules/logging/logging.service";
import { redact } from "@repo/logging/redact";
import type { Request } from "express";

import { RequestPath } from "~/http-logging/request-path";

const HIDDEN_SERVER_ERROR = "Internal server error";

interface FailureContext {
  code: unknown;
  statusCode: number;
  route: string;
  method: string;
  metadata: unknown;
}

function field(source: unknown, key: string): unknown {
  return typeof source === "object" && source !== null
    ? Reflect.get(source, key)
    : undefined;
}

function isKnownCode(
  code: unknown,
): code is keyof typeof EXCEPTION_TO_STATUS_MAP {
  return (
    typeof code === "string" && Object.hasOwn(EXCEPTION_TO_STATUS_MAP, code)
  );
}

function statusOf(exception: unknown): number {
  const code = field(exception, "code");
  if (isKnownCode(code)) {
    return EXCEPTION_TO_STATUS_MAP[code];
  }
  if (exception instanceof HttpException) {
    return exception.getStatus();
  }
  for (const key of ["statusCode", "status"]) {
    const candidate = field(exception, key);
    if (typeof candidate === "number") {
      return candidate;
    }
  }
  return HttpStatus.INTERNAL_SERVER_ERROR;
}

function ownMessage(exception: unknown): string {
  const message = field(exception, "message");
  return typeof message === "string" ? message : String(exception);
}

function reasonsOf(exception: HttpException): string | null {
  const reasons = field(exception.getResponse(), "message");
  if (
    Array.isArray(reasons) &&
    reasons.length > 0 &&
    reasons.every((reason) => typeof reason === "string")
  ) {
    return reasons.join("; ");
  }
  return null;
}

function publicMessage(exception: unknown): string {
  if (exception instanceof HttpException) {
    return reasonsOf(exception) ?? exception.message;
  }
  return ownMessage(exception);
}

function routeOf(request: Request): string {
  const route: unknown = request.route;
  const pattern = field(route, "path");
  if (typeof pattern === "string") {
    return pattern;
  }
  return RequestPath.of(request.url) ?? request.url;
}

function loggable(exception: unknown): { message: string; err: unknown } {
  const message = ownMessage(exception);
  const redacted = RequestPath.redact(message);
  if (redacted === message) {
    return { message, err: exception };
  }
  const name = field(exception, "name");
  return {
    message: redacted,
    err: { name: typeof name === "string" ? name : "Error", message: redacted },
  };
}

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  public constructor(
    private readonly adapterHost: HttpAdapterHost,
    private readonly config: CoreConfigService,
    private readonly logger: LoggingService,
  ) {}

  public catch(exception: unknown, host: ArgumentsHost): void {
    if (host.getType() !== "http") {
      return;
    }
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    const context: FailureContext = {
      code: field(exception, "code") ?? null,
      statusCode: statusOf(exception),
      route: routeOf(request),
      method: request.method,
      metadata: field(exception, "metadata") ?? null,
    };

    this.record(exception, context);

    const production = this.config.isProduction();
    const body: Record<string, unknown> = {
      statusCode: context.statusCode,
      code: context.code,
      message:
        production && context.statusCode >= 500
          ? HIDDEN_SERVER_ERROR
          : RequestPath.redact(publicMessage(exception)),
    };
    if (field(exception, "isMetadataPublic") === true) {
      body.metadata = field(exception, "metadata");
    }
    if (!production) {
      body.stack = field(exception, "stack");
    }

    this.adapterHost.httpAdapter.reply(
      http.getResponse(),
      body,
      context.statusCode,
    );
  }

  private record(exception: unknown, context: FailureContext): void {
    const { message, err } = loggable(exception);
    const fields = {
      err,
      ...context,
      metadata: redact(context.metadata),
    };
    if (context.statusCode >= 500) {
      this.logger.error(message, fields);
    } else if (context.statusCode >= 400) {
      this.logger.warn(message, fields);
    }
  }
}
