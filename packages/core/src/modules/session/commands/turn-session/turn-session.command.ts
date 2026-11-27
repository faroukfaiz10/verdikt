import { Command } from "@nestjs/cqrs";
import type { SessionState } from "@repo/core/modules/session/domain/session/session.types";

export interface TurnSessionProps {
  sessionId: string;
  state: SessionState;
}

export class TurnSessionCommand extends Command<void> {
  public constructor(public readonly props: TurnSessionProps) {
    super();
  }
}
