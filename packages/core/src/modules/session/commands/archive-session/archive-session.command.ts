import { Command } from "@nestjs/cqrs";

export interface ArchiveSessionProps {
  sessionId: string;
}

export class ArchiveSessionCommand extends Command<void> {
  public constructor(public readonly props: ArchiveSessionProps) {
    super();
  }
}
