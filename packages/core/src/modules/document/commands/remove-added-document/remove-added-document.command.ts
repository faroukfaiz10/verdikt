import { Command } from "@nestjs/cqrs";

export interface RemoveAddedDocumentProps {
  taskId: string;
  path: string;
}

export class RemoveAddedDocumentCommand extends Command<void> {
  public constructor(public readonly props: RemoveAddedDocumentProps) {
    super();
  }
}
