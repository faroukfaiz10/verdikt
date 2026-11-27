import type { NestExpressApplication } from "@nestjs/platform-express";
import { startPostgres } from "@repo/core/test-utils/postgres.container";
import type { StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import {
  AccountsFixtures,
  type Joined,
  OWNER_EMAIL,
  PASSWORD,
  join,
  signIn,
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

const UNKNOWN_MEMBER = "01900000-0000-7000-8000-000000000000";

describe("the members of an organization, as an admin sees and manages them", () => {
  let container: StartedPostgreSqlContainer;
  let app: NestExpressApplication;
  let baseUrl: string;
  let fixtures: AccountsFixtures;
  let owner: ServerClient;
  let ownerId: string;
  let admin: Joined;
  let thomas: Joined;
  let ines: Joined;

  beforeAll(async () => {
    container = await startPostgres();
    useServerEnvironment(container.getConnectionUri());
    ({ app, baseUrl } = await startServer());
    fixtures = new AccountsFixtures(container.getConnectionUri());
    const signedUp = await fixtures.signUpOwner(serverClient(baseUrl));
    owner = serverClient(baseUrl, signedUp.sessionToken);
    ownerId = signedUp.memberId;
    thomas = await join({ baseUrl, owner, email: "thomas.petit@example.com" });
    admin = await join({ baseUrl, owner, email: "lea.moreau@example.com" });
    await fixtures.query("update auth_user set role = 'admin' where id = $1", [
      admin.memberId,
    ]);
    ines = await join({ baseUrl, owner, email: "ines.laurent@example.com" });
    await signedInToken({
      baseUrl,
      email: "thomas.petit@example.com",
      password: PASSWORD,
    });
  });

  afterAll(async () => {
    await app?.close();
    await container?.stop();
  });

  it("lists the owner, then the admins, then the members, each by arrival", async () => {
    const { members } = await admin.client.members.list();

    expect(members.map(({ email, role }) => [email, role])).toEqual([
      [OWNER_EMAIL, "owner"],
      ["lea.moreau@example.com", "admin"],
      ["thomas.petit@example.com", "member"],
      ["ines.laurent@example.com", "member"],
    ]);
    expect(members[2]).toEqual({
      id: thomas.memberId,
      name: "Thomas Petit",
      email: "thomas.petit@example.com",
      role: "member",
      joinedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
      deviceCount: 2,
    });
  });

  it("gives any member the directory of every member's name, without an email or a role", async () => {
    const { members } = await thomas.client.members.directory();

    expect(members.map(({ id }) => id).toSorted()).toEqual(
      [ownerId, admin.memberId, thomas.memberId, ines.memberId].toSorted(),
    );
    expect(members.find(({ id }) => id === thomas.memberId)).toEqual({
      id: thomas.memberId,
      name: "Thomas Petit",
    });
    for (const member of members) {
      expect(Object.keys(member).toSorted()).toEqual(["id", "name"]);
    }
  });

  it("refuses the directory without a session", async () => {
    await expect(
      serverClient(baseUrl).members.directory(),
    ).rejects.toMatchObject({ code: "AUTH.UNAUTHORIZED", status: 401 });
  });

  it("counts only the devices whose session is still alive", async () => {
    await fixtures.query(
      "insert into auth_session (id, token, expires_at, user_id) values ('expired-1', 'expired-token-1', now() - interval '1 day', $1)",
      [ines.memberId],
    );

    const { members } = await owner.members.list();

    expect(members.find(({ id }) => id === ines.memberId)?.deviceCount).toBe(1);
  });

  it.each([
    {
      action: "removing",
      email: "zoe.blanc@example.com",
      act: (memberId: string) => owner.members.remove({ memberId }),
    },
    {
      action: "resetting",
      email: "yann.fabre@example.com",
      act: (memberId: string) => owner.members.resetPassword({ memberId }),
    },
  ])(
    "counts only the live devices it signs out when $action a member",
    async ({ email, act }) => {
      const member = await join({ baseUrl, owner, email });
      await fixtures.query(
        "insert into auth_session (id, token, expires_at, user_id) values ($2, $2, now() - interval '1 day', $1)",
        [member.memberId, `expired-${email}`],
      );

      await expect(act(member.memberId)).resolves.toEqual({
        devicesSignedOut: 1,
      });
      await expect(
        fixtures.query("select id from auth_session where user_id = $1", [
          member.memberId,
        ]),
      ).resolves.toEqual([]);
    },
  );

  it.each([
    ["members.list", (member: ServerClient) => member.members.list()],
    [
      "members.remove",
      (member: ServerClient) =>
        member.members.remove({ memberId: ines.memberId }),
    ],
    [
      "members.resetPassword",
      (member: ServerClient) =>
        member.members.resetPassword({ memberId: ines.memberId }),
    ],
    [
      "links.createReset",
      (member: ServerClient) =>
        member.links.createReset({ memberId: ines.memberId }),
    ],
  ])("forbids a member to call %s", async (_name, call) => {
    await expect(call(thomas.client)).rejects.toMatchObject({
      code: "AUTH.FORBIDDEN",
      status: 403,
    });
  });

  it.each([
    [
      "remove",
      (target: string) => admin.client.members.remove({ memberId: target }),
    ],
    [
      "reset",
      (target: string) =>
        admin.client.members.resetPassword({ memberId: target }),
    ],
    [
      "send a reset link to",
      (target: string) => admin.client.links.createReset({ memberId: target }),
    ],
  ])("lets nobody %s the owner or themselves", async (_name, act) => {
    for (const target of [ownerId, admin.memberId]) {
      await expect(act(target)).rejects.toMatchObject({
        code: "MEMBER.PROTECTED",
        status: 403,
      });
    }
    await expect(owner.account.me()).resolves.toMatchObject({
      member: { role: "owner" },
    });
    await expect(admin.client.account.me()).resolves.toMatchObject({
      member: { role: "admin" },
    });
  });

  it("lets the owner protect themselves too", async () => {
    await expect(
      owner.members.remove({ memberId: ownerId }),
    ).rejects.toMatchObject({ code: "MEMBER.PROTECTED" });
  });

  it("says a member it does not know is not found", async () => {
    await expect(
      owner.members.remove({ memberId: UNKNOWN_MEMBER }),
    ).rejects.toMatchObject({ code: "MEMBER.NOT_FOUND", status: 404 });
    await expect(
      owner.members.resetPassword({ memberId: UNKNOWN_MEMBER }),
    ).rejects.toMatchObject({ code: "MEMBER.NOT_FOUND", status: 404 });
    await expect(
      owner.links.createReset({ memberId: UNKNOWN_MEMBER }),
    ).rejects.toMatchObject({ code: "MEMBER.NOT_FOUND", status: 404 });
  });

  describe("when an admin removes a member", () => {
    let secondDevice: ServerClient;
    let removed: { devicesSignedOut: number };

    beforeAll(async () => {
      secondDevice = serverClient(
        baseUrl,
        await signedInToken({
          baseUrl,
          email: "thomas.petit@example.com",
          password: PASSWORD,
        }),
      );
      await secondDevice.account.me();
      removed = await admin.client.members.remove({
        memberId: thomas.memberId,
      });
    });

    it("tells how many devices it signed out", () => {
      expect(removed).toEqual({ devicesSignedOut: 3 });
    });

    it("refuses every device of the removed member on its next call", async () => {
      for (const device of [thomas.client, secondDevice]) {
        await expect(device.account.me()).rejects.toMatchObject({
          code: "AUTH.UNAUTHORIZED",
          status: 401,
        });
      }
    });

    it("takes the member off the list, and lets their password sign in no more", async () => {
      const { members } = await owner.members.list();

      expect(members.map(({ id }) => id)).not.toContain(thomas.memberId);
      const response = await signIn({
        baseUrl,
        email: "thomas.petit@example.com",
        password: PASSWORD,
      });
      expect(response.status).toBe(401);
    });

    it("takes the member out of the directory", async () => {
      const { members } = await ines.client.members.directory();

      expect(members.map(({ id }) => id)).not.toContain(thomas.memberId);
    });

    it("lets the same email be invited again, as a new member", async () => {
      const again = await join({
        baseUrl,
        owner,
        email: "thomas.petit@example.com",
      });

      expect(again.memberId).not.toBe(thomas.memberId);
      await expect(again.client.account.me()).resolves.toMatchObject({
        member: { email: "thomas.petit@example.com", role: "member" },
      });
    });

    it("says a second removal finds nobody", async () => {
      await expect(
        admin.client.members.remove({ memberId: thomas.memberId }),
      ).rejects.toMatchObject({ code: "MEMBER.NOT_FOUND" });
    });
  });
});
