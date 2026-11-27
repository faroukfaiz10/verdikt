import { Command } from "@nestjs/cqrs";

export interface RenameTaskProps {
  taskId: string;
  title: string;
}

export class RenameTaskCommand extends Command<void> {
  public constructor(public readonly props: RenameTaskProps) {
    super();
  }
}
