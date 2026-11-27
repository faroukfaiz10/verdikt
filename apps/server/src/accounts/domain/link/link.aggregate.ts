import { Entity } from "@repo/core/libs/ddd/entity.base";
import type { Role } from "@repo/server-contract/access";
import type { LinkKind, LinkState } from "@repo/server-contract/links.contract";

import {
  LinkExpiredException,
  LinkUsedException,
} from "~/accounts/domain/accounts.exceptions";
import type { LinkTokenVO } from "~/accounts/domain/link/link-token.vo";

const HOUR_MS = 60 * 60 * 1000;

const LIFETIME_HOURS = {
  invite: 7 * 24,
  reset: 24,
  "first-admin": 24,
} as const satisfies Record<LinkKind, number>;

const ROLE_GIVEN = {
  invite: "member",
  reset: "member",
  "first-admin": "owner",
} as const satisfies Record<LinkKind, Role>;

export interface LinkProps {
  kind: LinkKind;
  tokenHash: string;
  role: Role;
  email: string | null;
  memberId: string | null;
  createdBy: string | null;
  expiresAt: Date;
  consumedAt: Date | null;
  revokedAt: Date | null;
}

export class LinkAggregate extends Entity<LinkProps> {
  public static issue(issue: {
    id: string;
    kind: LinkKind;
    token: LinkTokenVO;
    email: string | null;
    memberId: string | null;
    createdBy: string | null;
    at: Date;
  }): LinkAggregate {
    return new LinkAggregate({
      id: issue.id,
      props: {
        kind: issue.kind,
        tokenHash: issue.token.hash(),
        role: ROLE_GIVEN[issue.kind],
        email: issue.email,
        memberId: issue.memberId,
        createdBy: issue.createdBy,
        expiresAt: new Date(
          issue.at.getTime() + LIFETIME_HOURS[issue.kind] * HOUR_MS,
        ),
        consumedAt: null,
        revokedAt: null,
      },
      createdAt: issue.at,
      updatedAt: issue.at,
    });
  }

  public get kind(): LinkKind {
    return this.props.kind;
  }

  public get tokenHash(): string {
    return this.props.tokenHash;
  }

  public get role(): Role {
    return this.props.role;
  }

  public get email(): string | null {
    return this.props.email;
  }

  public get memberId(): string | null {
    return this.props.memberId;
  }

  public get createdBy(): string | null {
    return this.props.createdBy;
  }

  public get expiresAt(): Date {
    return this.props.expiresAt;
  }

  public get consumedAt(): Date | null {
    return this.props.consumedAt;
  }

  public get revokedAt(): Date | null {
    return this.props.revokedAt;
  }

  public stateAt(at: Date): LinkState {
    if (this.props.consumedAt !== null) {
      return "used";
    }
    if (
      this.props.revokedAt !== null ||
      this.props.expiresAt.getTime() <= at.getTime()
    ) {
      return "expired";
    }
    return "valid";
  }

  public refusalAt(at: Date): LinkUsedException | LinkExpiredException | null {
    const state = this.stateAt(at);
    if (state === "used") {
      return new LinkUsedException();
    }
    if (state === "expired") {
      return new LinkExpiredException();
    }
    return null;
  }
}
