import { type DynamicModule, Global, Module } from "@nestjs/common";
import type { LogLevel } from "@repo/core/modules/config/config.config";
import { CoreConfigService } from "@repo/core/modules/config/config.service";
import {
  LOGGER,
  type LoggerFactory,
} from "@repo/core/modules/logging/adapters/logger/logger.port";
import { PinoLoggerAdapter } from "@repo/core/modules/logging/adapters/logger/pino-logger.adapter";
import { LoggingService } from "@repo/core/modules/logging/logging.service";
import { NestLoggerService } from "@repo/core/modules/logging/services/nest-logger/nest-logger.service";
import { createPinoLogger } from "@repo/logging/logger";

export interface LoggingOptions {
  service: string;
  useFactory: LoggerFactory;
}

export interface PinoLoggingOptions {
  service: string;
  bindings?: Record<string, string>;
}

function levelFor(config: CoreConfigService): LogLevel {
  return config.getLogLevel() ?? (config.isProduction() ? "info" : "debug");
}

@Global()
@Module({})
export class CoreLoggingModule {
  public static forPino({
    service,
    bindings,
  }: PinoLoggingOptions): DynamicModule {
    return CoreLoggingModule.forRoot({
      service,
      useFactory: (settings) =>
        new PinoLoggerAdapter(
          createPinoLogger({
            level: settings.level,
            bindings: { ...settings.bindings, ...bindings },
            destination: 1,
          }),
        ),
    });
  }

  public static forRoot({
    service,
    useFactory,
  }: LoggingOptions): DynamicModule {
    return {
      module: CoreLoggingModule,
      providers: [
        {
          provide: LOGGER,
          useFactory: (config: CoreConfigService) =>
            useFactory({ level: levelFor(config), bindings: { service } }),
          inject: [CoreConfigService],
        },
        NestLoggerService,
        LoggingService,
      ],
      exports: [LoggingService],
    };
  }
}
