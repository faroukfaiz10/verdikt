import { Inject, Injectable, type LoggerService } from "@nestjs/common";
import {
  LOGGER,
  type LogFields,
  type LoggerPort,
} from "@repo/core/modules/logging/adapters/logger/logger.port";
import { NestLoggerService } from "@repo/core/modules/logging/services/nest-logger/nest-logger.service";

@Injectable()
export class LoggingService implements LoggerPort {
  public constructor(
    @Inject(LOGGER) private readonly logger: LoggerPort,
    private readonly nest: NestLoggerService = new NestLoggerService(logger),
  ) {}

  public trace(message: string, fields?: LogFields): void {
    this.logger.trace(message, fields);
  }

  public debug(message: string, fields?: LogFields): void {
    this.logger.debug(message, fields);
  }

  public info(message: string, fields?: LogFields): void {
    this.logger.info(message, fields);
  }

  public warn(message: string, fields?: LogFields): void {
    this.logger.warn(message, fields);
  }

  public error(message: string, fields?: LogFields): void {
    this.logger.error(message, fields);
  }

  public fatal(message: string, fields?: LogFields): void {
    this.logger.fatal(message, fields);
  }

  public child(bindings: LogFields): LoggerPort {
    return this.logger.child(bindings);
  }

  public nestLogger(): LoggerService {
    return this.nest;
  }
}
