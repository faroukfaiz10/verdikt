import type {
  LogFields,
  LoggerPort,
} from "@repo/core/modules/logging/adapters/logger/logger.port";
import type { Logger } from "@repo/logging/logger";

export class PinoLoggerAdapter implements LoggerPort {
  public constructor(private readonly logger: Logger) {}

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
    return new PinoLoggerAdapter(this.logger.child(bindings));
  }
}
