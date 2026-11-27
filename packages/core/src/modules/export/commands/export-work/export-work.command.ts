import { Command } from "@nestjs/cqrs";
import type { ExportWorkResponseDto } from "@repo/core/modules/export/commands/export-work/export-work.response.dto";

export class ExportWorkCommand extends Command<ExportWorkResponseDto> {}
