import { Command } from "@nestjs/cqrs";

export interface AttachTerminalProps {
  terminalId: string;
}

export class AttachTerminalCommand extends Command<void> {
  public constructor(public readonly props: AttachTerminalProps) {
    super();
  }
}
