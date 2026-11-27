import {
  Inject,
  Injectable,
  Logger,
  type LoggerService,
  type LogLevel,
} from "@nestjs/common";
import {
  LOGGER,
  type LoggerPort,
} from "@repo/core/modules/logging/adapters/logger/logger.port";

const LEVELS = {
  log: "info",
  error: "error",
  warn: "warn",
  debug: "debug",
  verbose: "trace",
  fatal: "fatal",
} as const satisfies Record<LogLevel, string>;

@Injectable()
export class NestLoggerService implements LoggerService {
  public constructor(@Inject(LOGGER) private readonly logger: LoggerPort) {}

  public log(message: unknown, ...optionalParams: unknown[]): void {
    this.write("log", { message, optionalParams });
  }

  public error(message: unknown, ...optionalParams: unknown[]): void {
    this.write("error", { message, optionalParams });
  }

  public warn(message: unknown, ...optionalParams: unknown[]): void {
    this.write("warn", { message, optionalParams });
  }

  public debug(message: unknown, ...optionalParams: unknown[]): void {
    this.write("debug", { message, optionalParams });
  }

  public verbose(message: unknown, ...optionalParams: unknown[]): void {
    this.write("verbose", { message, optionalParams });
  }

  public fatal(message: unknown, ...optionalParams: unknown[]): void {
    this.write("fatal", { message, optionalParams });
  }

  private write(
    nestLevel: LogLevel,
    {
      message,
      optionalParams,
    }: { message: unknown; optionalParams: unknown[] },
  ): void {
    if (!Logger.isLevelEnabled(nestLevel)) {
      return;
    }
    const level = LEVELS[nestLevel];
    const params = [...optionalParams];
    const context =
      typeof params.at(-1) === "string" ? String(params.pop()) : null;
    const fields: Record<string, unknown> = {};

    if (context !== null) {
      fields.context = context;
    }

    const [first] = params;
    if (first instanceof Error) {
      fields.err = first;
    } else if (typeof first === "string" && level === "error") {
      fields.stack = first;
    }

    if (message instanceof Error) {
      this.logger[level](message.message, { ...fields, err: message });
      return;
    }

    if (typeof message === "object" && message !== null) {
      this.logger[level]("log", { ...fields, ...message });
      return;
    }

    this.logger[level](String(message), fields);
  }
}
