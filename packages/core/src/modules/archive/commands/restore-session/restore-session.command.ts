import { Command } from "@nestjs/cqrs";
import type { RestoredSessionResponseDto } from "@repo/core/modules/archive/commands/restore-session/restore-session.response.dto";

export interface RestoreSessionProps {
  taskId: string;
  sessionId: string;
}

export class RestoreSessionCommand extends Command<RestoredSessionResponseDto> {
  public constructor(public readonly props: RestoreSessionProps) {
    super();
  }
}
