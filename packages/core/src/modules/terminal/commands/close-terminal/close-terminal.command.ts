import { Command } from "@nestjs/cqrs";

export interface CloseTerminalProps {
  terminalId: string;
}

export class CloseTerminalCommand extends Command<void> {
  public constructor(public readonly props: CloseTerminalProps) {
    super();
  }
}
