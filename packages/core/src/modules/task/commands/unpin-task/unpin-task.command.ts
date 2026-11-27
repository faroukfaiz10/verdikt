import { Command } from "@nestjs/cqrs";

export interface UnpinTaskProps {
  taskId: string;
}

export class UnpinTaskCommand extends Command<void> {
  public constructor(public readonly props: UnpinTaskProps) {
    super();
  }
}
