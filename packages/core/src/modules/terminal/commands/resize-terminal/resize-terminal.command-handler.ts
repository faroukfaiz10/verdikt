import { Injectable } from "@nestjs/common";
import { CommandHandler, type ICommandHandler } from "@nestjs/cqrs";
import { ResizeTerminalCommand } from "@repo/core/modules/terminal/commands/resize-terminal/resize-terminal.command";
import { TerminalService } from "@repo/core/modules/terminal/terminal.service";

@CommandHandler(ResizeTerminalCommand)
@Injectable()
export class ResizeTerminalCommandHandler implements ICommandHandler<ResizeTerminalCommand> {
  public constructor(private readonly terminals: TerminalService) {}

  public execute({ props }: ResizeTerminalCommand): Promise<void> {
    this.terminals.resize(props);
    return Promise.resolve();
  }
}
