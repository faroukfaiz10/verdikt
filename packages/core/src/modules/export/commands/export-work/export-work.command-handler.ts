import { Injectable } from "@nestjs/common";
import { CommandHandler, type ICommandHandler } from "@nestjs/cqrs";
import { ExportWorkCommand } from "@repo/core/modules/export/commands/export-work/export-work.command";
import type { ExportWorkResponseDto } from "@repo/core/modules/export/commands/export-work/export-work.response.dto";
import { ExportService } from "@repo/core/modules/export/export.service";

@CommandHandler(ExportWorkCommand)
@Injectable()
export class ExportWorkCommandHandler implements ICommandHandler<ExportWorkCommand> {
  public constructor(private readonly exports: ExportService) {}

  public execute(_command: ExportWorkCommand): Promise<ExportWorkResponseDto> {
    return this.exports.run();
  }
}
