import { CqrsModule, QueryBus } from "@nestjs/cqrs";
import {
  HEALTH_DB,
  type HealthDb,
} from "@repo/core/modules/health/database/health.tables";
import { CoreHealthModule } from "@repo/core/modules/health/health.module";
import { GetHealthQuery } from "@repo/core/modules/health/queries/get-health/get-health.query";
import {
  DATABASE_CHECK_TIMEOUT_MS,
  GetHealthQueryHandler,
} from "@repo/core/modules/health/queries/get-health/get-health.query-handler";
import { LoggingService } from "@repo/core/modules/logging/logging.service";
import { createCoreTestingModule } from "@repo/core/test-utils/core-testing";
import {
  InMemoryDatabaseDialectAdapter,
  FakeLoggerAdapter,
} from "@repo/core/test-utils/fake-adapters";
import {
  DummyDriver,
  Kysely,
  SqliteAdapter,
  SqliteIntrospector,
  SqliteQueryCompiler,
} from "kysely";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

class HangingDriver extends DummyDriver {
  public override acquireConnection(): Promise<never> {
    return new Promise(() => undefined);
  }
}

function database(driver: DummyDriver): HealthDb {
  return new Kysely({
    dialect: {
      createAdapter: () => new SqliteAdapter(),
      createDriver: () => driver,
      createIntrospector: (kysely) => new SqliteIntrospector(kysely),
      createQueryCompiler: () => new SqliteQueryCompiler(),
    },
  });
}

function handlerOn(driver: DummyDriver): GetHealthQueryHandler {
  return new GetHealthQueryHandler(
    database(driver),
    new LoggingService(new FakeLoggerAdapter()),
  );
}

describe("GetHealthQueryHandler", () => {
  it("reports the database up while it answers, then down", async () => {
    const { module, logger } = await createCoreTestingModule({
      dialect: new InMemoryDatabaseDialectAdapter(),
      imports: [CqrsModule.forRoot(), CoreHealthModule],
    });
    await module.init();
    const queryBus = module.get(QueryBus);

    await expect(queryBus.execute(new GetHealthQuery())).resolves.toEqual({
      status: "up",
      checks: { database: "up" },
    });

    await module.get<symbol, HealthDb>(HEALTH_DB).destroy();

    await expect(queryBus.execute(new GetHealthQuery())).resolves.toEqual({
      status: "down",
      checks: { database: "down" },
    });
    expect(logger.messages("warn")).toContain("database health check failed");
  });
});

describe("GetHealthQueryHandler timing", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("reports down after its delay when the database never answers", async () => {
    const health = handlerOn(new HangingDriver()).execute(new GetHealthQuery());

    await vi.advanceTimersByTimeAsync(DATABASE_CHECK_TIMEOUT_MS);

    await expect(health).resolves.toEqual({
      status: "down",
      checks: { database: "down" },
    });
  });

  it("leaves no timer behind once the database has answered", async () => {
    await handlerOn(new DummyDriver()).execute(new GetHealthQuery());

    expect(vi.getTimerCount()).toBe(0);
  });
});
