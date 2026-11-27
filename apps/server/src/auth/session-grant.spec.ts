import { describe, expect, it } from "vitest";

import { PasswordCredential } from "~/auth/password-credential";
import { SessionGrant } from "~/auth/session-grant";

const AT = new Date("2026-11-14T10:00:00.000Z");

describe("SessionGrant", () => {
  const grant = new SessionGrant({
    id: "session-1",
    token: "t".repeat(32),
    at: AT,
    device: { deviceName: "Mac", appVersion: "0.1.0" },
  });

  it("lasts ninety days, like a session Better Auth opens", () => {
    expect(grant.expiresAt.toISOString()).toBe("2027-02-12T10:00:00.000Z");
  });

  it("writes the session row of its member, with the member's credential version", () => {
    expect(grant.rowFor({ id: "member-1", credentialVersion: 2 })).toEqual({
      id: "session-1",
      token: "t".repeat(32),
      expires_at: new Date("2027-02-12T10:00:00.000Z"),
      created_at: AT,
      updated_at: AT,
      user_id: "member-1",
      device_name: "Mac",
      app_version: "0.1.0",
      credential_version: 2,
    });
  });
});

describe("PasswordCredential", () => {
  it("writes the account row Better Auth reads a password from", () => {
    const credential = new PasswordCredential({
      id: "account-1",
      passwordHash: "salt:hash",
      at: AT,
    });

    expect(credential.rowFor("member-1")).toEqual({
      id: "account-1",
      account_id: "member-1",
      provider_id: "credential",
      user_id: "member-1",
      password: "salt:hash",
      created_at: AT,
      updated_at: AT,
    });
  });
});
