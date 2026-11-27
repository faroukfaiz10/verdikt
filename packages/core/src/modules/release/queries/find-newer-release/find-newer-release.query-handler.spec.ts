import { CqrsModule, QueryBus } from "@nestjs/cqrs";
import type { TestingModule } from "@nestjs/testing";
import { FakeReleaseAdapter } from "@repo/core/modules/release/adapters/release/fake-release.adapter";
import { RELEASE_PORT } from "@repo/core/modules/release/adapters/release/release.port";
import { FindNewerReleaseQuery } from "@repo/core/modules/release/queries/find-newer-release/find-newer-release.query";
import { CoreReleaseModule } from "@repo/core/modules/release/release.module";
import {
  createCoreTestingModule,
  type CoreTestingModule,
} from "@repo/core/test-utils/core-testing";
import { InMemoryDatabaseDialectAdapter } from "@repo/core/test-utils/fake-adapters";
import { afterEach, describe, expect, it } from "vitest";

const DAY_MS = 24 * 60 * 60 * 1000;
const RELEASE_URL = "https://github.com/verdikt-sh/verdikt/releases/tag/v0.3.0";

describe("FindNewerReleaseQueryHandler", () => {
  let module: TestingModule;
  let clock: CoreTestingModule["clock"];
  let releases: FakeReleaseAdapter;

  async function start(
    env: Record<string, string> = {
      VERDIKT_APP_VERSION: "0.2.1",
      VERDIKT_APP_CHANNEL: "stable",
    },
    testUrl: string | null = null,
  ): Promise<QueryBus> {
    releases = new FakeReleaseAdapter();
    ({ module, clock } = await createCoreTestingModule({
      dialect: new InMemoryDatabaseDialectAdapter(),
      env: { VERDIKT_HOST_ADAPTERS: "fake", ...env },
      imports: [CqrsModule.forRoot(), CoreReleaseModule.forRoot({ testUrl })],
      overrides: [{ provide: RELEASE_PORT, useValue: releases }],
    }));
    await module.init();
    return module.get(QueryBus);
  }

  afterEach(async () => {
    await module.close();
  });

  it("tells of a published release newer than the running app", async () => {
    const queryBus = await start();
    releases.published = { version: "0.3.0", url: RELEASE_URL };

    await expect(
      queryBus.execute(new FindNewerReleaseQuery()),
    ).resolves.toEqual({ version: "0.3.0", url: RELEASE_URL });
  });

  it("tells of nothing when the running app is the latest release or newer", async () => {
    const queryBus = await start();

    for (const version of ["0.2.1", "0.2.0", "0.1.9"]) {
      releases.published = { version, url: RELEASE_URL };
      clock.advance(DAY_MS);

      await expect(
        queryBus.execute(new FindNewerReleaseQuery()),
      ).resolves.toBeNull();
    }
  });

  it("compares versions by number, not as text", async () => {
    const queryBus = await start({
      VERDIKT_APP_VERSION: "0.9.0",
      VERDIKT_APP_CHANNEL: "stable",
    });
    releases.published = { version: "0.10.0", url: RELEASE_URL };

    await expect(
      queryBus.execute(new FindNewerReleaseQuery()),
    ).resolves.toEqual({ version: "0.10.0", url: RELEASE_URL });
  });

  it("tells of nothing when no release is published", async () => {
    const queryBus = await start();

    await expect(
      queryBus.execute(new FindNewerReleaseQuery()),
    ).resolves.toBeNull();
  });

  it("stays silent when the releases cannot be read", async () => {
    const queryBus = await start();
    releases.failure = new Error("offline");

    await expect(
      queryBus.execute(new FindNewerReleaseQuery()),
    ).resolves.toBeNull();
  });

  it("asks for the latest release at most once a day", async () => {
    const queryBus = await start();
    releases.published = { version: "0.3.0", url: RELEASE_URL };

    await Promise.all([
      queryBus.execute(new FindNewerReleaseQuery()),
      queryBus.execute(new FindNewerReleaseQuery()),
    ]);
    clock.advance(DAY_MS - 1);
    await queryBus.execute(new FindNewerReleaseQuery());

    expect(releases.asked).toBe(1);

    clock.advance(1);
    await queryBus.execute(new FindNewerReleaseQuery());

    expect(releases.asked).toBe(2);
  });

  it("waits a day before asking again after a failure", async () => {
    const queryBus = await start();
    releases.failure = new Error("offline");
    await queryBus.execute(new FindNewerReleaseQuery());
    releases.failure = null;
    releases.published = { version: "0.3.0", url: RELEASE_URL };

    await expect(
      queryBus.execute(new FindNewerReleaseQuery()),
    ).resolves.toBeNull();
    expect(releases.asked).toBe(1);
  });

  it("never asks from a build of another channel than stable", async () => {
    for (const channel of ["dev", "beta", "test"]) {
      const queryBus = await start({
        VERDIKT_APP_VERSION: "0.2.1",
        VERDIKT_APP_CHANNEL: channel,
      });
      releases.published = { version: "0.3.0", url: RELEASE_URL };

      await expect(
        queryBus.execute(new FindNewerReleaseQuery()),
      ).resolves.toBeNull();
      expect(releases.asked).toBe(0);
      await module.close();
    }
  });

  it("checks as a stable build from a dev or test build given a test releases URL, and only from those", async () => {
    for (const [channel, asked] of [
      ["dev", 1],
      ["test", 1],
      ["beta", 0],
    ] as const) {
      const queryBus = await start(
        { VERDIKT_APP_VERSION: "0.2.1", VERDIKT_APP_CHANNEL: channel },
        "http://127.0.0.1:9/releases/latest",
      );
      releases.published = { version: "0.3.0", url: RELEASE_URL };

      await expect(
        queryBus.execute(new FindNewerReleaseQuery()),
      ).resolves.toEqual(
        asked === 1 ? { version: "0.3.0", url: RELEASE_URL } : null,
      );
      expect(releases.asked).toBe(asked);
      await module.close();
    }
  });
});
