import type { MemberResponseDto } from "~/accounts/dto/member.response.dto";

export interface AcceptLinkResponseDto {
  sessionToken: string;
  expiresAt: Date;
  member: MemberResponseDto;
}
