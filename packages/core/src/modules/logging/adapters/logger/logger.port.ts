import type { LogLevel } from "@repo/core/modules/config/config.config";

export type LogFields = Readonly<Record<string, unknown>>;

export const LOGGER = Symbol("LOGGER");

export interface LoggerPort {
  trace(message: string, fields?: LogFields): void;
  debug(message: string, fields?: LogFields): void;
  info(message: string, fields?: LogFields): void;
  warn(message: string, fields?: LogFields): void;
  error(message: string, fields?: LogFields): void;
  fatal(message: string, fields?: LogFields): void;
  child(bindings: LogFields): LoggerPort;
}

export interface LoggerSettings {
  level: LogLevel;
  bindings: LogFields;
}

export type LoggerFactory = (settings: LoggerSettings) => LoggerPort;

export const LOG_LEVEL_SEVERITY: Readonly<Record<LogLevel, number>> = {
  trace: 10,
  debug: 20,
  info: 30,
  warn: 40,
  error: 50,
  fatal: 60,
};
