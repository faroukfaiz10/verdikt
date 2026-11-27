import type { Role } from "@repo/server-contract/access";

import type { MemberEntity } from "~/accounts/domain/member/member.entity";

export interface MemberResponseDto {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export class MemberResponseMapper {
  public toResponse(member: MemberEntity): MemberResponseDto {
    return {
      id: member.id,
      name: member.name,
      email: member.email,
      role: member.role,
    };
  }
}
