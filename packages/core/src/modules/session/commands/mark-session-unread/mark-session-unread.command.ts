import { Command } from "@nestjs/cqrs";

export interface MarkSessionUnreadProps {
  sessionId: string;
}

export class MarkSessionUnreadCommand extends Command<void> {
  public constructor(public readonly props: MarkSessionUnreadProps) {
    super();
  }
}
