import { Command } from "@nestjs/cqrs";

export interface MoveTaskProps {
  taskId: string;
  beforeTaskId: string | null;
}

export class MoveTaskCommand extends Command<void> {
  public constructor(public readonly props: MoveTaskProps) {
    super();
  }
}
