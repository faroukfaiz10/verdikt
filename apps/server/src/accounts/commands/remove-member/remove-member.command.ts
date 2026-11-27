import { Command } from "@nestjs/cqrs";

import type { RemoveMemberResponseDto } from "~/accounts/commands/remove-member/remove-member.response.dto";

export interface RemoveMemberProps {
  actorId: string;
  memberId: string;
}

export class RemoveMemberCommand extends Command<RemoveMemberResponseDto> {
  public constructor(public readonly props: RemoveMemberProps) {
    super();
  }
}
