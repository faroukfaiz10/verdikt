import { Command } from "@nestjs/cqrs";
import type { PtySize } from "@repo/core/modules/pty/adapters/pty/pty.port";
import type { TerminalProgram } from "@repo/core/modules/terminal/terminal.config";

export interface OpenTerminalProps extends PtySize {
  terminalId: string;
  program: TerminalProgram;
  cwd: string | null;
  taskId: string | null;
  sessionId: string | null;
}

export class OpenTerminalCommand extends Command<void> {
  public constructor(public readonly props: OpenTerminalProps) {
    super();
  }
}
