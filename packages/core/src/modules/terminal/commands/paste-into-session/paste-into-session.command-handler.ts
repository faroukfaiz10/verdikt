import { Injectable } from "@nestjs/common";
import { CommandHandler, type ICommandHandler } from "@nestjs/cqrs";
import { PasteIntoSessionCommand } from "@repo/core/modules/terminal/commands/paste-into-session/paste-into-session.command";
import { TerminalService } from "@repo/core/modules/terminal/terminal.service";

@CommandHandler(PasteIntoSessionCommand)
@Injectable()
export class PasteIntoSessionCommandHandler implements ICommandHandler<PasteIntoSessionCommand> {
  public constructor(private readonly terminals: TerminalService) {}

  public execute({ props }: PasteIntoSessionCommand): Promise<void> {
    return this.terminals.pasteIntoSession(props);
  }
}
