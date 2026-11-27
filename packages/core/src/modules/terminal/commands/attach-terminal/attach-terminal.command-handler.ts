import { Injectable } from "@nestjs/common";
import { CommandHandler, type ICommandHandler } from "@nestjs/cqrs";
import { AttachTerminalCommand } from "@repo/core/modules/terminal/commands/attach-terminal/attach-terminal.command";
import { TerminalService } from "@repo/core/modules/terminal/terminal.service";

@CommandHandler(AttachTerminalCommand)
@Injectable()
export class AttachTerminalCommandHandler implements ICommandHandler<AttachTerminalCommand> {
  public constructor(private readonly terminals: TerminalService) {}

  public execute({ props }: AttachTerminalCommand): Promise<void> {
    this.terminals.attach(props);
    return Promise.resolve();
  }
}
