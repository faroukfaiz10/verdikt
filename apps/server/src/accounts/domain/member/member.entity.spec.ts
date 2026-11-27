import type { Role } from "@repo/server-contract/access";
import { describe, expect, it } from "vitest";

import { MemberEntity } from "~/accounts/domain/member/member.entity";

const AT = new Date("2026-11-14T10:00:00.000Z");

function member(id: string, role: Role): MemberEntity {
  return new MemberEntity({
    id,
    props: { name: "Thomas Petit", email: "thomas.petit@example.com", role },
    createdAt: AT,
    updatedAt: AT,
  });
}

describe("MemberEntity", () => {
  it.each(["admin", "member"] as const)(
    "lets an admin act on another %s",
    (role) => {
      expect(member("thomas", role).refusalFor("lea")).toBeNull();
    },
  );

  it("protects the owner from everyone", () => {
    expect(member("marie", "owner").refusalFor("lea")).toMatchObject({
      code: "MEMBER.PROTECTED",
    });
  });

  it("protects a member from themselves", () => {
    expect(member("lea", "admin").refusalFor("lea")).toMatchObject({
      code: "MEMBER.PROTECTED",
    });
  });

  it("joined when it was created", () => {
    expect(member("thomas", "member").joinedAt).toBe(AT);
  });
});
