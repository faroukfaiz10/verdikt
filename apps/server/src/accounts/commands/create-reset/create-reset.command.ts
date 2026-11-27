import { Command } from "@nestjs/cqrs";

import type { CreateResetResponseDto } from "~/accounts/commands/create-reset/create-reset.response.dto";

export interface CreateResetProps {
  createdBy: string;
  memberId: string;
}

export class CreateResetCommand extends Command<CreateResetResponseDto> {
  public constructor(public readonly props: CreateResetProps) {
    super();
  }
}
