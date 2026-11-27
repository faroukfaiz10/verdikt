import { Command } from "@nestjs/cqrs";

export interface AddDocumentProps {
  taskId: string;
  path: string;
}

export class AddDocumentCommand extends Command<void> {
  public constructor(public readonly props: AddDocumentProps) {
    super();
  }
}
