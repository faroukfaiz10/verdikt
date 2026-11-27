import { Command } from "@nestjs/cqrs";

export interface ArchiveTaskProps {
  taskId: string;
}

export class ArchiveTaskCommand extends Command<void> {
  public constructor(public readonly props: ArchiveTaskProps) {
    super();
  }
}
