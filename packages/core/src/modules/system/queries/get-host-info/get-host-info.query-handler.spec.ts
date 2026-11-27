import { CqrsModule, QueryBus } from "@nestjs/cqrs";
import type { TestingModule } from "@nestjs/testing";
import { GetHostInfoQuery } from "@repo/core/modules/system/queries/get-host-info/get-host-info.query";
import { CoreSystemModule } from "@repo/core/modules/system/system.module";
import { SystemService } from "@repo/core/modules/system/system.service";
import { createCoreTestingModule } from "@repo/core/test-utils/core-testing";
import { InMemoryDatabaseDialectAdapter } from "@repo/core/test-utils/fake-adapters";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

describe("GetHostInfoQueryHandler", () => {
  let module: TestingModule;
  let queryBus: QueryBus;

  beforeEach(async () => {
    ({ module } = await createCoreTestingModule({
      dialect: new InMemoryDatabaseDialectAdapter(),
      env: { VERDIKT_APP_VERSION: "1.2.3", VERDIKT_HOST_ADAPTERS: "fake" },
      imports: [CqrsModule.forRoot(), CoreSystemModule],
    }));
    await module.init();
    queryBus = module.get(QueryBus);
  });

  afterEach(async () => {
    await module.close();
  });

  it("reports no boot time while the host is starting", async () => {
    await expect(queryBus.execute(new GetHostInfoQuery())).resolves.toEqual({
      version: "1.2.3",
      channel: "dev",
      platform: "fake",
      pid: 4242,
      startedAt: "2026-01-01T00:00:00.000Z",
      bootMs: null,
    });
  });

  it("reports the release channel the host was started for", async () => {
    const { module: beta } = await createCoreTestingModule({
      dialect: new InMemoryDatabaseDialectAdapter(),
      env: { VERDIKT_APP_CHANNEL: "beta", VERDIKT_HOST_ADAPTERS: "fake" },
      imports: [CqrsModule.forRoot(), CoreSystemModule],
    });
    await beta.init();

    try {
      const info = await beta.get(QueryBus).execute(new GetHostInfoQuery());
      expect(info.channel).toBe("beta");
    } finally {
      await beta.close();
    }
  });

  it("reports the boot time once the host is ready", async () => {
    const bootMs = module.get(SystemService).markReady();

    const info = await queryBus.execute(new GetHostInfoQuery());

    expect(info.bootMs).toBe(bootMs);
  });
});
