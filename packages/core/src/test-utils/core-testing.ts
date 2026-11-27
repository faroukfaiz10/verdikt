import type { DynamicModule, InjectionToken, Type } from "@nestjs/common";
import { Test, type TestingModule } from "@nestjs/testing";
import { CLOCK_PORT } from "@repo/core/modules/clock/adapters/clock/clock.port";
import { FakeClockAdapter } from "@repo/core/modules/clock/adapters/clock/fake-clock.adapter";
import { CoreClockModule } from "@repo/core/modules/clock/clock.module";
import { CoreConfigModule } from "@repo/core/modules/config/config.module";
import type { DatabaseDialectPort } from "@repo/core/modules/database/adapters/database-dialect/database-dialect.port";
import { CoreDatabaseModule } from "@repo/core/modules/database/database.module";
import { FakeLoggerAdapter } from "@repo/core/modules/logging/adapters/logger/fake-logger.adapter";
import { CoreLoggingModule } from "@repo/core/modules/logging/logging.module";
import type { Migrations } from "@repo/db/migrator/database-migrator";
import type { ColumnsByTable } from "@repo/db/table-columns/table-columns";

export interface CoreTestingModule {
  module: TestingModule;
  logger: FakeLoggerAdapter;
  clock: FakeClockAdapter;
}

export async function createCoreTestingModule(options: {
  dialect: DatabaseDialectPort;
  migrations?: Migrations;
  columns?: ColumnsByTable;
  env?: Record<string, string>;
  imports?: (Type | DynamicModule)[];
  overrides?: { provide: InjectionToken; useValue: unknown }[];
}): Promise<CoreTestingModule> {
  const logger = new FakeLoggerAdapter();
  const clock = new FakeClockAdapter();
  const builder = Test.createTestingModule({
    imports: [
      CoreConfigModule.forRoot({
        configOptions: {
          ignoreEnvFile: true,
          skipProcessEnv: true,
          load: [() => options.env ?? {}],
        },
      }),
      CoreLoggingModule.forRoot({
        service: "test",
        useFactory: () => logger,
      }),
      CoreClockModule,
      CoreDatabaseModule.forRoot({
        useFactory: () => options.dialect,
        ...(options.migrations === undefined
          ? {}
          : { migrations: options.migrations }),
        ...(options.columns === undefined ? {} : { columns: options.columns }),
      }),
      ...(options.imports ?? []),
    ],
  });
  builder.overrideProvider(CLOCK_PORT).useValue(clock);
  for (const { provide, useValue } of options.overrides ?? []) {
    builder.overrideProvider(provide).useValue(useValue);
  }
  const module = await builder.compile();

  return { module, logger, clock };
}
