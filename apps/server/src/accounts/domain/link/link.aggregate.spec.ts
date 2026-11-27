import { describe, expect, it } from "vitest";

import {
  LinkExpiredException,
  LinkUsedException,
} from "~/accounts/domain/accounts.exceptions";
import { LinkTokenVO } from "~/accounts/domain/link/link-token.vo";
import { LinkAggregate } from "~/accounts/domain/link/link.aggregate";

const AT = new Date("2026-11-14T10:00:00.000Z");

function issue(kind: "invite" | "reset" | "first-admin"): LinkAggregate {
  return LinkAggregate.issue({
    id: "link-1",
    kind,
    token: new LinkTokenVO({ value: "A".repeat(43) }),
    email: null,
    memberId: null,
    createdBy: null,
    at: AT,
  });
}

function restored(changes: {
  consumedAt?: Date;
  revokedAt?: Date;
}): LinkAggregate {
  const link = issue("invite");
  return new LinkAggregate({
    id: link.id,
    props: {
      kind: link.kind,
      tokenHash: link.tokenHash,
      role: link.role,
      email: null,
      memberId: null,
      createdBy: null,
      expiresAt: link.expiresAt,
      consumedAt: changes.consumedAt ?? null,
      revokedAt: changes.revokedAt ?? null,
    },
    createdAt: AT,
    updatedAt: AT,
  });
}

describe("LinkAggregate", () => {
  it.each([
    { kind: "invite", expiresAt: "2026-11-21T10:00:00.000Z", role: "member" },
    { kind: "reset", expiresAt: "2026-11-15T10:00:00.000Z", role: "member" },
    {
      kind: "first-admin",
      expiresAt: "2026-11-15T10:00:00.000Z",
      role: "owner",
    },
  ] as const)(
    "issues a $kind link that lasts until $expiresAt and gives the $role role",
    ({ kind, expiresAt, role }) => {
      const link = issue(kind);

      expect(link.expiresAt.toISOString()).toBe(expiresAt);
      expect(link.role).toBe(role);
      expect(link.tokenHash).toBe(
        "0f007385b6f9d4b7eeb2748605afe1a984a0a3bfa3f014d09e2a784ce9e5cd1a",
      );
    },
  );

  it("is valid until it expires, then expired", () => {
    const link = issue("invite");

    expect(link.stateAt(new Date("2026-11-21T09:59:59.999Z"))).toBe("valid");
    expect(link.stateAt(new Date("2026-11-21T10:00:00.000Z"))).toBe("expired");
  });

  it("reads as used once consumed, even after it expired", () => {
    const link = restored({ consumedAt: AT });

    expect(link.stateAt(new Date("2026-12-01T00:00:00.000Z"))).toBe("used");
  });

  it("reads as expired once revoked", () => {
    const link = restored({ revokedAt: AT });

    expect(link.stateAt(AT)).toBe("expired");
  });

  it("may be accepted while valid", () => {
    expect(issue("invite").refusalAt(AT)).toBeNull();
  });

  it.each([
    {
      name: "a consumed link",
      link: () => restored({ consumedAt: AT }),
      refusal: LinkUsedException,
    },
    {
      name: "a revoked link",
      link: () => restored({ revokedAt: AT }),
      refusal: LinkExpiredException,
    },
    {
      name: "a consumed and revoked link",
      link: () => restored({ consumedAt: AT, revokedAt: AT }),
      refusal: LinkUsedException,
    },
  ])("refuses $name with the error of its state", ({ link, refusal }) => {
    expect(link().refusalAt(AT)).toBeInstanceOf(refusal);
  });

  it("refuses a link once it expired", () => {
    expect(
      issue("invite").refusalAt(new Date("2026-11-21T10:00:00.000Z")),
    ).toBeInstanceOf(LinkExpiredException);
  });
});
