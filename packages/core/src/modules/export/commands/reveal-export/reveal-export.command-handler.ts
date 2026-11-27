import { Injectable } from "@nestjs/common";
import { CommandHandler, type ICommandHandler } from "@nestjs/cqrs";
import { RevealExportCommand } from "@repo/core/modules/export/commands/reveal-export/reveal-export.command";
import { ExportService } from "@repo/core/modules/export/export.service";

@CommandHandler(RevealExportCommand)
@Injectable()
export class RevealExportCommandHandler implements ICommandHandler<RevealExportCommand> {
  public constructor(private readonly exports: ExportService) {}

  public execute({ props }: RevealExportCommand): Promise<void> {
    return this.exports.reveal(props.name);
  }
}
