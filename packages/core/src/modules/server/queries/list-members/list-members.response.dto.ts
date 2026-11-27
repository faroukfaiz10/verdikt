import type { ListedMember } from "@repo/core/modules/server/services/member/member.types";

export interface ListMembersResponseDto {
  members: ListedMember[];
}
