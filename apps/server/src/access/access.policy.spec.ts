import { describe, expect, it } from "vitest";

import { AccessPolicy } from "~/access/access.policy";

const policy = new AccessPolicy();
const inviter = { permissions: ["member:invite" as const] };

describe("AccessPolicy", () => {
  it("lets anyone call a public route", () => {
    expect(policy.decide("public", null)).toBe("allowed");
  });

  it.each([
    ["member" as const],
    [{ permission: "member:list" as const }],
    [null],
  ])("asks a caller who is not signed in to sign in, for %j", (access) => {
    expect(policy.decide(access, null)).toBe("unauthorized");
  });

  it("lets a signed-in member call a member route", () => {
    expect(policy.decide("member", { permissions: [] })).toBe("allowed");
  });

  it("lets a member holding the permission call its route", () => {
    expect(policy.decide({ permission: "member:invite" }, inviter)).toBe(
      "allowed",
    );
  });

  it("forbids a member without the permission", () => {
    expect(policy.decide({ permission: "member:remove" }, inviter)).toBe(
      "forbidden",
    );
  });

  it("forbids a signed-in member a route that declares no access", () => {
    expect(policy.decide(null, inviter)).toBe("forbidden");
  });
});
