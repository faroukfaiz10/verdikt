import { ConsoleLogger, Logger } from "@nestjs/common";
import { FakeLoggerAdapter } from "@repo/core/modules/logging/adapters/logger/fake-logger.adapter";
import { NestLoggerService } from "@repo/core/modules/logging/services/nest-logger/nest-logger.service";
import { afterEach, describe, expect, it } from "vitest";

describe("NestLoggerService", () => {
  afterEach(() => {
    Logger.overrideLogger([
      "log",
      "error",
      "warn",
      "debug",
      "verbose",
      "fatal",
    ]);
    Logger.overrideLogger(new ConsoleLogger());
  });

  it("passes Nest's context as a field", () => {
    const logger = new FakeLoggerAdapter();

    new NestLoggerService(logger).log(
      "Mapped {/health, GET} route",
      "RouterExplorer",
    );

    expect(logger.entries).toEqual([
      {
        level: "info",
        message: "Mapped {/health, GET} route",
        fields: { context: "RouterExplorer" },
      },
    ]);
  });

  it("keeps the stack Nest hands to error", () => {
    const logger = new FakeLoggerAdapter();

    new NestLoggerService(logger).error(
      "boom",
      "Error: boom\n    at x",
      "ExceptionHandler",
    );

    expect(logger.entries[0]).toEqual({
      level: "error",
      message: "boom",
      fields: { context: "ExceptionHandler", stack: "Error: boom\n    at x" },
    });
  });

  it("maps verbose to trace", () => {
    const logger = new FakeLoggerAdapter();

    new NestLoggerService(logger).verbose("details");

    expect(logger.messages("trace")).toEqual(["details"]);
  });

  it("drops the levels Nest was told to leave out", () => {
    const logger = new FakeLoggerAdapter();
    const service = new NestLoggerService(logger);
    Logger.overrideLogger(["error", "warn"]);
    Logger.overrideLogger(service);

    service.log("dependencies initialized", "InstanceLoader");
    service.debug("debug");
    service.verbose("verbose");
    service.fatal("fatal");
    service.warn("careful");
    service.error("broken");

    expect(logger.entries.map((entry) => entry.level)).toEqual([
      "fatal",
      "warn",
      "error",
    ]);
  });

  it("writes every level when Nest was given none", () => {
    const logger = new FakeLoggerAdapter();
    const service = new NestLoggerService(logger);
    Logger.overrideLogger(service);

    service.log("log");
    service.debug("debug");

    expect(logger.messages()).toEqual(["log", "debug"]);
  });
});
