import type { AuthUserTable } from "@repo/db/postgres/tables/auth-user.table";
import type { LinkTable } from "@repo/db/postgres/tables/link.table";
import { ROLES, type Role } from "@repo/server-contract/access";
import {
  LINK_KINDS,
  type LinkKind,
} from "@repo/server-contract/links.contract";
import type { Insertable, Selectable } from "kysely";

import { LinkAggregate } from "~/accounts/domain/link/link.aggregate";
import { MemberEntity } from "~/accounts/domain/member/member.entity";

export type LinkRow = Selectable<LinkTable>;

export type MemberRow = Pick<
  Selectable<AuthUserTable>,
  "id" | "name" | "email" | "role" | "created_at" | "updated_at"
>;

function kindOf(value: string): LinkKind {
  const kind = LINK_KINDS.find((candidate) => candidate === value);
  if (kind === undefined) {
    throw new Error(`a link of unknown kind ${value} is in the database`);
  }
  return kind;
}

function roleOf(value: string | null): Role {
  const role = ROLES.find((candidate) => candidate === value);
  if (role === undefined) {
    throw new Error(
      `a member of unknown role ${String(value)} is in the database`,
    );
  }
  return role;
}

export class LinkMapper {
  public toDomain(row: LinkRow): LinkAggregate {
    return new LinkAggregate({
      id: row.id,
      props: {
        kind: kindOf(row.kind),
        tokenHash: row.token_hash,
        role: roleOf(row.role),
        email: row.email,
        memberId: row.member_id,
        createdBy: row.created_by,
        expiresAt: row.expires_at,
        consumedAt: row.consumed_at,
        revokedAt: row.revoked_at,
      },
      createdAt: row.created_at,
      updatedAt: row.created_at,
    });
  }

  public toPersistence(link: LinkAggregate): Insertable<LinkTable> {
    return {
      id: link.id,
      kind: link.kind,
      token_hash: link.tokenHash,
      role: link.role,
      email: link.email,
      member_id: link.memberId,
      created_by: link.createdBy,
      created_at: link.createdAt,
      expires_at: link.expiresAt,
      consumed_at: link.consumedAt,
      revoked_at: link.revokedAt,
    };
  }

  public toMember(row: MemberRow): MemberEntity {
    return new MemberEntity({
      id: row.id,
      props: { name: row.name, email: row.email, role: roleOf(row.role) },
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    });
  }
}
