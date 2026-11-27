import { Entity } from "@repo/core/libs/ddd/entity.base";
import type { Role } from "@repo/server-contract/access";

import { MemberProtectedException } from "~/accounts/domain/accounts.exceptions";

export interface MemberProps {
  name: string;
  email: string;
  role: Role;
}

export class MemberEntity extends Entity<MemberProps> {
  public get name(): string {
    return this.props.name;
  }

  public get email(): string {
    return this.props.email;
  }

  public get role(): Role {
    return this.props.role;
  }

  public get joinedAt(): Date {
    return this.createdAt;
  }

  public refusalFor(actorId: string): MemberProtectedException | null {
    return this.id === actorId || this.props.role === "owner"
      ? new MemberProtectedException()
      : null;
  }
}
