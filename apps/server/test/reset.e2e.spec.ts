import type { NestExpressApplication } from "@nestjs/platform-express";
import { startPostgres } from "@repo/core/test-utils/postgres.container";
import { SIGN_IN_REFUSED_CODE } from "@repo/server-contract/sign-in";
import type { StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import {
  AccountsFixtures,
  type Joined,
  PASSWORD,
  type SignInParams,
  join,
  signIn as signInFrom,
  signedInToken as signedInTokenFrom,
  tokenOf,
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

const NEW_PASSWORD = "a brand new passphrase";

const addresses = { next: 1 };

function fromAnotherAddress(params: SignInParams): SignInParams {
  addresses.next += 1;
  return {
    ...params,
    headers: {
      ...params.headers,
      "x-forwarded-for": `10.0.0.${addresses.next}`,
    },
  };
}

function signIn(params: SignInParams): Promise<Response> {
  return signInFrom(fromAnotherAddress(params));
}

function signedInToken(params: SignInParams): Promise<string> {
  return signedInTokenFrom(fromAnotherAddress(params));
}

describe("resetting a member's password", () => {
  let container: StartedPostgreSqlContainer;
  let app: NestExpressApplication;
  let baseUrl: string;
  let fixtures: AccountsFixtures;
  let anonymous: ServerClient;
  let owner: ServerClient;
  let ownerName: string;

  beforeAll(async () => {
    container = await startPostgres();
    useServerEnvironment(container.getConnectionUri(), {
      TRUSTED_PROXIES: "loopback",
    });
    ({ app, baseUrl } = await startServer());
    fixtures = new AccountsFixtures(container.getConnectionUri());
    anonymous = serverClient(baseUrl);
    owner = serverClient(
      baseUrl,
      (await fixtures.signUpOwner(anonymous)).sessionToken,
    );
    ownerName = (await owner.account.me()).member.name;
  });

  afterAll(async () => {
    await app?.close();
    await container?.stop();
  });

  describe("from the link to the new password", () => {
    const email = "thomas.petit@example.com";
    let thomas: Joined;
    let otherDevice: ServerClient;
    let resetToken: string;

    beforeAll(async () => {
      thomas = await join({ baseUrl, owner, email });
      otherDevice = serverClient(
        baseUrl,
        await signedInToken({ baseUrl, email, password: PASSWORD }),
      );
    });

    it("issues a reset link that lasts a day and changes nothing yet", async () => {
      const before = Date.now();

      const link = await owner.links.createReset({ memberId: thomas.memberId });
      resetToken = tokenOf(link.url);

      expect(link.url).toMatch(/\/reset\/[A-Za-z0-9_-]{43}$/);
      const lifetime = Date.parse(link.expiresAt) - before;
      expect(lifetime).toBeGreaterThan(24 * 3_600_000 - 60_000);
      expect(lifetime).toBeLessThanOrEqual(24 * 3_600_000 + 60_000);
      await expect(thomas.client.account.me()).resolves.toBeDefined();
      await expect(otherDevice.account.me()).resolves.toBeDefined();
      expect(
        (await signIn({ baseUrl, email, password: PASSWORD })).status,
      ).toBe(200);
      await expect(
        anonymous.links.inspect({ token: resetToken }),
      ).resolves.toMatchObject({
        kind: "reset",
        state: "valid",
        invitedBy: ownerName,
        email,
      });
    });

    it("stops the old password and signs every device out at once", async () => {
      const reset = await owner.members.resetPassword({
        memberId: thomas.memberId,
      });

      expect(reset).toEqual({ devicesSignedOut: 3 });
      for (const device of [thomas.client, otherDevice]) {
        await expect(device.account.me()).rejects.toMatchObject({
          code: "AUTH.UNAUTHORIZED",
        });
      }
      const response = await signIn({ baseUrl, email, password: PASSWORD });
      expect(response.status).toBe(401);
      await expect(response.json()).resolves.toMatchObject({
        code: SIGN_IN_REFUSED_CODE,
      });
      await expect(
        fixtures.query("select id from auth_session where user_id = $1", [
          thomas.memberId,
        ]),
      ).resolves.toEqual([]);
    });

    it("sets the new password with the link and opens a session for the same member", async () => {
      const accepted = await anonymous.links.accept({
        token: resetToken,
        password: NEW_PASSWORD,
        deviceName: "Thomas's Mac",
        appVersion: "0.1.0",
      });

      expect(accepted.member).toEqual({
        id: thomas.memberId,
        name: "Thomas Petit",
        email,
        role: "member",
      });
      await expect(
        serverClient(baseUrl, accepted.sessionToken).account.me(),
      ).resolves.toMatchObject({ member: { id: thomas.memberId } });
      expect(
        (await signIn({ baseUrl, email, password: NEW_PASSWORD })).status,
      ).toBe(200);
      expect(
        (await signIn({ baseUrl, email, password: PASSWORD })).status,
      ).toBe(401);
    });

    it("works once", async () => {
      await expect(
        anonymous.links.accept({
          token: resetToken,
          password: NEW_PASSWORD,
          deviceName: "Mac",
          appVersion: "0.1.0",
        }),
      ).rejects.toMatchObject({ code: "LINK.USED", status: 409 });
    });
  });

  it("signs out every device when the link is accepted without a reset before it", async () => {
    const email = "ines.laurent@example.com";
    const ines = await join({ baseUrl, owner, email });
    const link = await owner.links.createReset({ memberId: ines.memberId });

    const accepted = await anonymous.links.accept({
      token: tokenOf(link.url),
      password: NEW_PASSWORD,
      deviceName: "Mac",
      appVersion: "0.1.0",
    });

    await expect(ines.client.account.me()).rejects.toMatchObject({
      code: "AUTH.UNAUTHORIZED",
    });
    await expect(
      serverClient(baseUrl, accepted.sessionToken).account.me(),
    ).resolves.toMatchObject({ member: { email } });
  });

  describe("a link revoked from a closed dialog", () => {
    let alex: Joined;

    beforeAll(async () => {
      alex = await join({ baseUrl, owner, email: "alex.martin@example.com" });
    });

    it("reads as expired and is refused", async () => {
      const link = await owner.links.createReset({ memberId: alex.memberId });
      const token = tokenOf(link.url);

      await expect(owner.links.revoke({ linkId: link.id })).resolves.toEqual(
        {},
      );

      await expect(anonymous.links.inspect({ token })).resolves.toMatchObject({
        state: "expired",
        invitedBy: null,
        email: null,
      });
      await expect(
        anonymous.links.accept({
          token,
          password: NEW_PASSWORD,
          deviceName: "Mac",
          appVersion: "0.1.0",
        }),
      ).rejects.toMatchObject({ code: "LINK.EXPIRED", status: 410 });
      await expect(alex.client.account.me()).resolves.toBeDefined();
    });

    it("revokes an invitation the same way, and twice without harm", async () => {
      const link = await owner.links.createInvitation({});

      await owner.links.revoke({ linkId: link.id });
      await owner.links.revoke({ linkId: link.id });

      await expect(
        anonymous.links.inspect({ token: tokenOf(link.url) }),
      ).resolves.toMatchObject({ state: "expired" });
    });

    it("says a link it does not know is not found", async () => {
      await expect(
        owner.links.revoke({ linkId: "01900000-0000-7000-8000-000000000000" }),
      ).rejects.toMatchObject({ code: "LINK.NOT_FOUND", status: 404 });
    });

    it("forbids a member to revoke a link", async () => {
      const link = await owner.links.createInvitation({});

      await expect(
        alex.client.links.revoke({ linkId: link.id }),
      ).rejects.toMatchObject({ code: "AUTH.FORBIDDEN", status: 403 });
    });
  });

  it("refuses and deletes a session opened with a credential version a reset left behind", async () => {
    const lea = await join({ baseUrl, owner, email: "lea.moreau@example.com" });
    await fixtures.query(
      "update auth_user set credential_version = credential_version + 1 where id = $1",
      [lea.memberId],
    );

    await expect(lea.client.account.me()).rejects.toMatchObject({
      code: "AUTH.UNAUTHORIZED",
    });
    await expect(
      fixtures.query("select id from auth_session where token = $1", [
        lea.sessionToken,
      ]),
    ).resolves.toEqual([]);
  });

  describe("a sign-in that races a reset (Better Auth #11648)", () => {
    it("keeps no session from a password checked before a reset committed", async () => {
      const email = "nina.roux@example.com";
      const nina = await join({ baseUrl, owner, email });
      const sessionsLocked = await fixtures.lockSessions();
      let racing: Promise<Response> | null = null;
      try {
        racing = signIn({ baseUrl, email, password: PASSWORD });
        await sessionsLocked.waitForSessionInsert();
        await sessionsLocked.commitReset(nina.memberId);
      } finally {
        await sessionsLocked.release();
      }

      const response = await racing;
      expect(response?.status).toBe(200);
      const body: unknown = await response?.json();
      const token =
        typeof body === "object" && body !== null
          ? Reflect.get(body, "token")
          : null;
      expect(typeof token).toBe("string");
      await expect(
        serverClient(baseUrl, String(token)).account.me(),
      ).rejects.toMatchObject({ code: "AUTH.UNAUTHORIZED" });
      await expect(
        fixtures.query("select id from auth_session where token = $1", [token]),
      ).resolves.toEqual([]);
    });

    it("stamps a session with the version the server read, never one the client sends", async () => {
      const email = "paul.girard@example.com";
      await join({ baseUrl, owner, email });

      const token = await signedInToken({
        baseUrl,
        email,
        password: PASSWORD,
        headers: { "x-verdikt-credential-version": "7" },
      });

      await expect(
        serverClient(baseUrl, token).account.me(),
      ).resolves.toMatchObject({ member: { email } });
    });
  });

  it("refuses to sign in an account a reset left without a password", async () => {
    const hugo = await join({
      baseUrl,
      owner,
      email: "hugo.bernard@example.com",
    });
    await fixtures.query(
      "update auth_account set password = null where user_id = $1",
      [hugo.memberId],
    );

    const response = await signIn({
      baseUrl,
      email: "hugo.bernard@example.com",
      password: PASSWORD,
    });

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toMatchObject({
      code: SIGN_IN_REFUSED_CODE,
    });
  });
});
