import { Command } from "@nestjs/cqrs";

export interface RenameSessionProps {
  sessionId: string;
  title: string;
}

export class RenameSessionCommand extends Command<void> {
  public constructor(public readonly props: RenameSessionProps) {
    super();
  }
}
