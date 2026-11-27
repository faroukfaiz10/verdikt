import type { MemberResponseDto } from "~/accounts/dto/member.response.dto";

interface ListedMemberResponseDto extends MemberResponseDto {
  joinedAt: Date;
  deviceCount: number;
}

export interface ListMembersResponseDto {
  members: ListedMemberResponseDto[];
}
