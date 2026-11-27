import { Command } from "@nestjs/cqrs";

export interface ViewSessionProps {
  sessionId: string | null;
  opened: boolean;
}

export class ViewSessionCommand extends Command<void> {
  public constructor(public readonly props: ViewSessionProps) {
    super();
  }
}
