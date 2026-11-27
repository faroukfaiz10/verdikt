import type { ArgumentsHost } from "@nestjs/common";
import { BadRequestException, NotFoundException } from "@nestjs/common";
import type { HttpAdapterHost } from "@nestjs/core";
import { ArgumentInvalidException } from "@repo/core/libs/exceptions/exception";
import { ExceptionBase } from "@repo/core/libs/exceptions/exception.base";
import { CoreConfigService } from "@repo/core/modules/config/config.service";
import { LoggingService } from "@repo/core/modules/logging/logging.service";
import { FakeLoggerAdapter } from "@repo/core/test-utils/fake-adapters";
import { describe, expect, it, vi } from "vitest";

import { HttpExceptionFilter } from "~/http-logging/http-exception.filter";

interface FakeRequest {
  method: string;
  url: string;
  route?: { path: string };
}

class QuotaException extends ExceptionBase {
  public readonly code = "QUOTA.EXCEEDED";

  public override readonly isMetadataPublic = true;
}

class SecretException extends ExceptionBase {
  public readonly code = "SECRET.LEAK";
}

function setup(nodeEnv: "production" | "development" = "development") {
  const reply =
    vi.fn<(response: unknown, body: unknown, status: number) => void>();
  const logger = new FakeLoggerAdapter();
  const adapterHost = { httpAdapter: { reply } } as unknown as HttpAdapterHost;
  const filter = new HttpExceptionFilter(
    adapterHost,
    new CoreConfigService({ NODE_ENV: nodeEnv }),
    new LoggingService(logger),
  );
  const response = { tag: "response" };

  function fire(
    exception: unknown,
    request: FakeRequest = { method: "POST", url: "/orders?draft=1" },
  ) {
    const host = {
      getType: () => "http",
      switchToHttp: () => ({
        getRequest: () => request,
        getResponse: () => response,
      }),
    } as unknown as ArgumentsHost;
    filter.catch(exception, host);
    const call = reply.mock.calls.at(-1);
    if (call === undefined) {
      throw new Error("the filter did not reply");
    }
    expect(call[0]).toBe(response);
    return { body: call[1] as Record<string, unknown>, status: call[2] };
  }

  return { filter, fire, logger, reply };
}

describe("HttpExceptionFilter", () => {
  it("answers an argument exception with 400 and logs a warning", () => {
    const { fire, logger } = setup();

    const { body, status } = fire(
      new ArgumentInvalidException("quantity must be positive"),
    );

    expect(status).toBe(400);
    expect(body).toMatchObject({
      statusCode: 400,
      code: "GENERIC.ARGUMENT_INVALID",
      message: "quantity must be positive",
    });
    expect(logger.messages("warn")).toEqual(["quantity must be positive"]);
    expect(logger.messages("error")).toEqual([]);
  });

  it("joins the reasons of a validation error", () => {
    const { fire } = setup();

    const { body, status } = fire(
      new BadRequestException(["sku is required", "qty must be an integer"]),
    );

    expect(status).toBe(400);
    expect(body.message).toBe("sku is required; qty must be an integer");
  });

  it("uses the single reason of a bad request as is", () => {
    const { fire } = setup();

    expect(fire(new BadRequestException("sku is malformed")).body.message).toBe(
      "sku is malformed",
    );
  });

  it("answers a Nest not-found with 404 and a null code", () => {
    const { fire } = setup();

    const { body, status } = fire(new NotFoundException("no such order"));

    expect(status).toBe(404);
    expect(body.code).toBeNull();
    expect(body.message).toBe("no such order");
  });

  it("hides a server error in production", () => {
    const { fire, logger } = setup("production");

    const { body, status } = fire(new Error("socket hang up"));

    expect(status).toBe(500);
    expect(body.message).not.toContain("socket hang up");
    expect(body.message).toMatch(/internal server error/i);
    expect(body).not.toHaveProperty("stack");
    expect(logger.messages("error")).toEqual(["socket hang up"]);
  });

  it("shows a server error and its stack in development", () => {
    const { fire } = setup("development");
    const error = new Error("socket hang up");

    const { body, status } = fire(error);

    expect(status).toBe(500);
    expect(body.message).toBe("socket hang up");
    expect(body.stack).toBe(error.stack);
  });

  it("keeps a client error message in production", () => {
    const { fire } = setup("production");

    expect(fire(new NotFoundException("no such order")).body.message).toBe(
      "no such order",
    );
  });

  it.each(["statusCode", "status"])("uses a numeric %s property", (key) => {
    const { fire, logger } = setup();

    const { status, body } = fire(
      Object.assign(new Error("teapot"), { [key]: 418 }),
    );

    expect(status).toBe(418);
    expect(body.statusCode).toBe(418);
    expect(logger.messages("warn")).toEqual(["teapot"]);
  });

  it("prefers statusCode over status", () => {
    const { fire } = setup();

    expect(
      fire(Object.assign(new Error("x"), { statusCode: 409, status: 418 }))
        .status,
    ).toBe(409);
  });

  it("echoes an unknown code with a 500", () => {
    const { fire } = setup();

    const { body, status } = fire(
      Object.assign(new Error("refused"), { code: "ECONNREFUSED" }),
    );

    expect(status).toBe(500);
    expect(body.code).toBe("ECONNREFUSED");
  });

  it("logs nothing below 400", () => {
    const { fire, logger } = setup();

    fire(Object.assign(new Error("moved"), { status: 302 }));

    expect(logger.entries).toEqual([]);
  });

  it("shows metadata only when public, but always logs it", () => {
    const { fire, logger } = setup();

    const open = fire(
      new QuotaException("over quota", { metadata: { limit: 10 } }),
    );
    const hidden = fire(
      new SecretException("leak", { metadata: { key: "k-1" } }),
    );

    expect(open.body.metadata).toEqual({ limit: 10 });
    expect(hidden.body).not.toHaveProperty("metadata");
    expect(logger.entries.map((entry) => entry.fields.metadata)).toEqual([
      { limit: 10 },
      { key: "k-1" },
    ]);
  });

  it("redacts the secrets of the metadata it logs", () => {
    const { fire, logger } = setup();

    fire(
      new SecretException("leak", {
        metadata: {
          apiKey: "sk-live",
          target: "postgres://app:s3cr3t@db/verdikt",
          nested: { "Set-Cookie": "sid=1", attempt: 2 },
        },
      }),
    );

    expect(logger.entries[0]?.fields.metadata).toEqual({
      apiKey: "[REDACTED]",
      target: "postgres://app:[REDACTED]@db/verdikt",
      nested: { "Set-Cookie": "[REDACTED]", attempt: 2 },
    });
  });

  it("logs the exception with its context fields", () => {
    const { fire, logger } = setup();
    const exception = new ArgumentInvalidException("bad", {
      metadata: { field: "qty" },
    });

    fire(exception, {
      method: "PUT",
      url: "/orders/9?x=1",
      route: { path: "/orders/:id" },
    });

    expect(logger.entries[0]?.fields).toEqual({
      err: exception,
      code: "GENERIC.ARGUMENT_INVALID",
      statusCode: 400,
      route: "/orders/:id",
      method: "PUT",
      metadata: { field: "qty" },
    });
  });

  it("masks the token of a link page in the route, the message and the error it logs", () => {
    const { fire, logger } = setup();

    const { body } = fire(
      new NotFoundException("Cannot GET /invite/k7Qm2x9RtVbA4nLp/more"),
      { method: "GET", url: "/invite/k7Qm2x9RtVbA4nLp/more?x=1" },
    );

    expect(body.message).toBe("Cannot GET /invite/[redacted]/more");
    expect(JSON.stringify(logger.entries)).not.toContain("k7Qm2x9RtVbA4nLp");
    expect(logger.entries[0]?.fields).toMatchObject({
      route: "/invite/[redacted]/more",
      err: {
        name: "NotFoundException",
        message: "Cannot GET /invite/[redacted]/more",
      },
    });
  });

  it("falls back to the URL path for the route", () => {
    const { fire, logger } = setup();

    fire(new Error("a"), { method: "GET", url: "/carts/3?coupon=yes" });

    expect(logger.entries[0]?.fields).toMatchObject({
      route: "/carts/3",
      method: "GET",
      code: null,
      metadata: null,
    });
  });

  it("ignores contexts that are not HTTP", () => {
    const { filter, reply, logger } = setup();

    const handle = filter.catch.bind(filter);
    handle(new Error("rpc"), {
      getType: () => "rpc",
    } as unknown as ArgumentsHost);

    expect(reply).not.toHaveBeenCalled();
    expect(logger.entries).toEqual([]);
  });
});
