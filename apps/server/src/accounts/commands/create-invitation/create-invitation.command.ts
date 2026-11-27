import { Command } from "@nestjs/cqrs";

import type { CreateInvitationResponseDto } from "~/accounts/commands/create-invitation/create-invitation.response.dto";

export interface CreateInvitationProps {
  createdBy: string;
  email: string | null;
}

export class CreateInvitationCommand extends Command<CreateInvitationResponseDto> {
  public constructor(public readonly props: CreateInvitationProps) {
    super();
  }
}
