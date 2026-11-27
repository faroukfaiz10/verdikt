import { ExportWorkCommand } from "@repo/core/modules/export/commands/export-work/export-work.command";
import type { ExportWorkResponseDto } from "@repo/core/modules/export/commands/export-work/export-work.response.dto";
import { RevealExportCommand } from "@repo/core/modules/export/commands/reveal-export/reveal-export.command";
import type { ExportDone, Exported, RevealExportInput } from "@repo/sdk";

export function toExportWorkCommand(): ExportWorkCommand {
  return new ExportWorkCommand();
}

export function toExported({
  name,
  shownPath,
}: ExportWorkResponseDto): Exported {
  return { name, shownPath };
}

export function toRevealExportCommand({
  name,
}: RevealExportInput): RevealExportCommand {
  return new RevealExportCommand({ name });
}

export function toExportDone(_done: void): ExportDone {
  return null;
}
