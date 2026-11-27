import { Injectable } from "@nestjs/common";
import { CommandHandler, type ICommandHandler } from "@nestjs/cqrs";
import { CloseTerminalCommand } from "@repo/core/modules/terminal/commands/close-terminal/close-terminal.command";
import { TerminalService } from "@repo/core/modules/terminal/terminal.service";

@CommandHandler(CloseTerminalCommand)
@Injectable()
export class CloseTerminalCommandHandler implements ICommandHandler<CloseTerminalCommand> {
  public constructor(private readonly terminals: TerminalService) {}

  public execute({ props }: CloseTerminalCommand): Promise<void> {
    return this.terminals.close(props);
  }
}
