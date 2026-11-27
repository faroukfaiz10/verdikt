import { Command } from "@nestjs/cqrs";

export interface PasteIntoSessionProps {
  sessionId: string;
  text: string;
}

export class PasteIntoSessionCommand extends Command<void> {
  public constructor(public readonly props: PasteIntoSessionProps) {
    super();
  }
}
