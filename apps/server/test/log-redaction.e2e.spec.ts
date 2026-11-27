import { createServer } from "node:net";

import { startPostgres } from "@repo/core/test-utils/postgres.container";
import {
  APP_VERSION_HEADER,
  DEVICE_NAME_HEADER,
  signInResponseSchema,
} from "@repo/server-contract/sign-in";
import type { StartedPostgreSqlContainer } from "@testcontainers/postgresql";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { OWNER_EMAIL, PASSWORD, signIn, tokenOf } from "./accounts-fixtures";
import { BuiltServer, assertBuilt } from "./built-server";
import { serverClient } from "./server-under-test";

const FIRST_ADMIN_LINE = "Open this link to create the first admin account";

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const address = probe.address();
      const port =
        typeof address === "object" && address !== null ? address.port : 0;
      probe.close(() => resolve(port));
    });
  });
}

describe("the logs of a whole journey through the server", () => {
  let container: StartedPostgreSqlContainer;
  let server: BuiltServer;
  const secrets: string[] = [PASSWORD];
  let firstAdminToken: string;

  beforeAll(async () => {
    assertBuilt();
    container = await startPostgres();
    server = new BuiltServer({
      databaseUrl: container.getConnectionUri(),
      port: await freePort(),
      logLevel: "debug",
    });
    await server.firstAnswer("/ready");
    const line =
      server
        .output()
        .split("\n")
        .find((entry) => entry.includes(FIRST_ADMIN_LINE)) ?? "";
    firstAdminToken = tokenOf(
      /(http\S+\/invite\/[A-Za-z0-9_-]{43})/.exec(line)?.[1] ?? "",
    );

    const { baseUrl } = server;
    const anonymous = serverClient(baseUrl);
    await fetch(`${baseUrl}/invite/${firstAdminToken}`);
    await fetch(`${baseUrl}/invite/${firstAdminToken}/more?x=1`);
    await anonymous.links.inspect({ token: firstAdminToken });
    const owner = await anonymous.links.accept({
      token: firstAdminToken,
      email: OWNER_EMAIL,
      password: PASSWORD,
      deviceName: "Mac",
      appVersion: "0.1.0",
    });
    secrets.push(owner.sessionToken);
    await anonymous.links
      .accept({
        token: firstAdminToken,
        email: OWNER_EMAIL,
        password: PASSWORD,
        deviceName: "Mac",
        appVersion: "0.1.0",
      })
      .catch(() => null);

    const signedIn = await signIn({
      baseUrl,
      email: OWNER_EMAIL,
      password: PASSWORD,
      headers: { [DEVICE_NAME_HEADER]: "Mac", [APP_VERSION_HEADER]: "0.1.0" },
    });
    const { token: signInToken } = signInResponseSchema.parse(
      await signedIn.json(),
    );
    secrets.push(signInToken);
    await signIn({
      baseUrl,
      email: OWNER_EMAIL,
      password: "a wrong password!",
    });

    const invitation = await serverClient(
      baseUrl,
      signInToken,
    ).links.createInvitation({});
    const invitationToken = tokenOf(invitation.url);
    secrets.push(invitationToken);
    await fetch(`${baseUrl}/invite/${invitationToken}`);
    await fetch(`${baseUrl}/reset/${invitationToken}`);
    await anonymous.links.inspect({ token: invitationToken });
    const member = await anonymous.links.accept({
      token: invitationToken,
      email: "thomas.petit@example.com",
      password: PASSWORD,
      deviceName: "Mac",
      appVersion: "0.1.0",
    });
    secrets.push(member.sessionToken);
    await serverClient(baseUrl, member.sessionToken).account.me();

    const admin = serverClient(baseUrl, signInToken);
    const reset = await admin.links.createReset({
      memberId: member.member.id,
    });
    const resetToken = tokenOf(reset.url);
    secrets.push(resetToken);
    await fetch(`${baseUrl}/reset/${resetToken}`);
    await anonymous.links.inspect({ token: resetToken });
    await admin.members.resetPassword({ memberId: member.member.id });
    const newPassword = "a new passphrase after the reset";
    secrets.push(newPassword);
    const resetSession = await anonymous.links.accept({
      token: resetToken,
      password: newPassword,
      deviceName: "Mac",
      appVersion: "0.1.0",
    });
    secrets.push(resetSession.sessionToken);
    const resetMember = serverClient(baseUrl, resetSession.sessionToken);
    const { devices } = await resetMember.devices.list();
    await resetMember.devices
      .signOut({ deviceId: "not-a-device" })
      .catch(() => null);
    await admin.members.list();
    const revoked = await admin.links.createInvitation({});
    secrets.push(tokenOf(revoked.url));
    await admin.links.revoke({ linkId: revoked.id });
    await resetMember.devices.signOut({ deviceId: devices[0]?.id ?? "" });
    await admin.members.remove({ memberId: member.member.id });
    await resetMember.account.me().catch(() => null);
    await server.stop();
  });

  afterAll(async () => {
    await server?.stop();
    await container?.stop();
  });

  it("holds no token nor password", () => {
    const output = server.output();

    for (const secret of secrets) {
      expect(output).not.toContain(secret);
    }
  });

  it("holds the first admin token on its one line, and nowhere else", () => {
    const lines = server
      .output()
      .split("\n")
      .filter((line) => line.includes(firstAdminToken));

    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain(FIRST_ADMIN_LINE);
  });

  it("logs the paths of the link pages with the token masked", () => {
    expect(server.output()).toContain('"path":"/invite/[redacted]"');
    expect(server.output()).toContain('"path":"/reset/[redacted]"');
  });
});
