import { Command } from "@nestjs/cqrs";

export interface PinTaskProps {
  taskId: string;
}

export class PinTaskCommand extends Command<void> {
  public constructor(public readonly props: PinTaskProps) {
    super();
  }
}
