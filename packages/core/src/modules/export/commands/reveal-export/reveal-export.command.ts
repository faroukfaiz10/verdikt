import { Command } from "@nestjs/cqrs";

export interface RevealExportProps {
  name: string;
}

export class RevealExportCommand extends Command<void> {
  public constructor(public readonly props: RevealExportProps) {
    super();
  }
}
