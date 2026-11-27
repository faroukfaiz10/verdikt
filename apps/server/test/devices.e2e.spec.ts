import type { NestExpressApplication } from "@nestjs/platform-express";
import { startPostgres } from "@repo/core/test-utils/postgres.container";
import {
  APP_VERSION_HEADER,
  DEVICE_NAME_HEADER,
} from "@repo/server-contract/sign-in";
import type { StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import {
  AccountsFixtures,
  type Joined,
  PASSWORD,
  join,
  signedInToken,
} from "./accounts-fixtures";
import {
  type ServerClient,
  serverClient,
  useServerEnvironment,
} from "./server-under-test";

async function startServer(): Promise<{
  app: NestExpressApplication;
  baseUrl: string;
}> {
  vi.resetModules();
  const { createApp } = await import("~/app.factory");
  const { StartupService } = await import("~/startup/startup.service");
  const app = await createApp();
  await app.listen(0, "127.0.0.1");
  await app.get(StartupService).run();
  return { app, baseUrl: await app.getUrl() };
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

describe("the devices a member is signed in on", () => {
  const email = "alex.martin@example.com";
  let container: StartedPostgreSqlContainer;
  let app: NestExpressApplication;
  let baseUrl: string;
  let fixtures: AccountsFixtures;
  let owner: ServerClient;
  let airSession: Joined;
  let pro: ServerClient;

  beforeAll(async () => {
    container = await startPostgres();
    useServerEnvironment(container.getConnectionUri());
    ({ app, baseUrl } = await startServer());
    fixtures = new AccountsFixtures(container.getConnectionUri());
    owner = serverClient(
      baseUrl,
      (await fixtures.signUpOwner(serverClient(baseUrl))).sessionToken,
    );
    airSession = await join({
      baseUrl,
      owner,
      email,
      deviceName: "Alex's MacBook Air",
    });
    await fixtures.query(
      "update auth_session set created_at = now() - interval '3 days', updated_at = now() - interval '3 days' where user_id = $1",
      [airSession.memberId],
    );
    pro = serverClient(
      baseUrl,
      await signedInToken({
        baseUrl,
        email,
        password: PASSWORD,
        headers: {
          [DEVICE_NAME_HEADER]: encodeURIComponent("MacBook Pro 14″"),
          [APP_VERSION_HEADER]: "0.1.1",
        },
      }),
    );
  });

  afterAll(async () => {
    await app?.close();
    await container?.stop();
  });

  it("lists this device first, then the others, with their name, version and dates", async () => {
    const { devices } = await pro.devices.list();
    const { deviceId } = await pro.account.me();

    expect(devices).toEqual([
      {
        id: deviceId,
        name: "MacBook Pro 14″",
        appVersion: "0.1.1",
        signedInAt: expect.stringMatching(ISO_DATE),
        lastActiveAt: expect.stringMatching(ISO_DATE),
        current: true,
      },
      {
        id: expect.any(String),
        name: "Alex's MacBook Air",
        appVersion: "0.1.0",
        signedInAt: expect.stringMatching(ISO_DATE),
        lastActiveAt: expect.stringMatching(ISO_DATE),
        current: false,
      },
    ]);
    const air = devices[1];
    expect(Date.now() - Date.parse(air?.lastActiveAt ?? "")).toBeGreaterThan(
      3 * 24 * 3_600_000 - 60_000,
    );
  });

  it("names no device a sign-in did not name", async () => {
    const unnamed = serverClient(
      baseUrl,
      await signedInToken({ baseUrl, email, password: PASSWORD }),
    );

    const { devices } = await unnamed.devices.list();

    expect(devices[0]).toMatchObject({
      current: true,
      name: null,
      appVersion: null,
    });
    await unnamed.devices.signOut({ deviceId: devices[0]?.id ?? "" });
  });

  it("says a device of another member is not found, and leaves it signed in", async () => {
    const { deviceId: ownerDevice } = await owner.account.me();

    await expect(
      pro.devices.signOut({ deviceId: ownerDevice }),
    ).rejects.toMatchObject({ code: "DEVICE.NOT_FOUND", status: 404 });
    await expect(owner.account.me()).resolves.toBeDefined();
  });

  it("says a device it never saw is not found", async () => {
    await expect(
      pro.devices.signOut({ deviceId: "no-such-device" }),
    ).rejects.toMatchObject({ code: "DEVICE.NOT_FOUND" });
  });

  it("signs another device out, which is refused on its next call", async () => {
    const { deviceId } = await airSession.client.account.me();

    await expect(pro.devices.signOut({ deviceId })).resolves.toEqual({});

    await expect(airSession.client.account.me()).rejects.toMatchObject({
      code: "AUTH.UNAUTHORIZED",
      status: 401,
    });
    const { devices } = await pro.devices.list();
    expect(devices.map(({ id }) => id)).not.toContain(deviceId);
  });
});
