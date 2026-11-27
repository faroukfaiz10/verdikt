import { Command } from "@nestjs/cqrs";
import type { PtySize } from "@repo/core/modules/pty/adapters/pty/pty.port";

export interface ResizeTerminalProps extends PtySize {
  terminalId: string;
}

export class ResizeTerminalCommand extends Command<void> {
  public constructor(public readonly props: ResizeTerminalProps) {
    super();
  }
}
