import type { LogLevel } from "@repo/core/modules/config/config.config";
import type {
  LogFields,
  LoggerPort,
} from "@repo/core/modules/logging/adapters/logger/logger.port";

export interface FakeLogEntry {
  level: LogLevel;
  message: string;
  fields: LogFields;
}

export class FakeLoggerAdapter implements LoggerPort {
  public constructor(
    public readonly entries: FakeLogEntry[] = [],
    private readonly bindings: LogFields = {},
  ) {}

  public trace(message: string, fields?: LogFields): void {
    this.record("trace", { message, fields: fields ?? null });
  }

  public debug(message: string, fields?: LogFields): void {
    this.record("debug", { message, fields: fields ?? null });
  }

  public info(message: string, fields?: LogFields): void {
    this.record("info", { message, fields: fields ?? null });
  }

  public warn(message: string, fields?: LogFields): void {
    this.record("warn", { message, fields: fields ?? null });
  }

  public error(message: string, fields?: LogFields): void {
    this.record("error", { message, fields: fields ?? null });
  }

  public fatal(message: string, fields?: LogFields): void {
    this.record("fatal", { message, fields: fields ?? null });
  }

  public child(bindings: LogFields): LoggerPort {
    return new FakeLoggerAdapter(this.entries, {
      ...this.bindings,
      ...bindings,
    });
  }

  public messages(level?: LogLevel): string[] {
    return this.entries
      .filter((entry) => level === undefined || entry.level === level)
      .map((entry) => entry.message);
  }

  private record(
    level: LogLevel,
    { message, fields }: { message: string; fields: LogFields | null },
  ): void {
    this.entries.push({
      level,
      message,
      fields: { ...this.bindings, ...fields },
    });
  }
}
