import { Command } from "@nestjs/cqrs";

import type { ResetPasswordResponseDto } from "~/accounts/commands/reset-password/reset-password.response.dto";

export interface ResetPasswordProps {
  actorId: string;
  memberId: string;
}

export class ResetPasswordCommand extends Command<ResetPasswordResponseDto> {
  public constructor(public readonly props: ResetPasswordProps) {
    super();
  }
}
