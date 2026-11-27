import { Injectable } from "@nestjs/common";
import { CommandHandler, type ICommandHandler } from "@nestjs/cqrs";
import { OpenTerminalCommand } from "@repo/core/modules/terminal/commands/open-terminal/open-terminal.command";
import { TerminalService } from "@repo/core/modules/terminal/terminal.service";

@CommandHandler(OpenTerminalCommand)
@Injectable()
export class OpenTerminalCommandHandler implements ICommandHandler<OpenTerminalCommand> {
  public constructor(private readonly terminals: TerminalService) {}

  public execute({ props }: OpenTerminalCommand): Promise<void> {
    return this.terminals.open(props);
  }
}
