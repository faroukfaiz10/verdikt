import { Command } from "@nestjs/cqrs";

export interface DismissDocumentOfferProps {
  taskId: string;
  path: string;
}

export class DismissDocumentOfferCommand extends Command<void> {
  public constructor(public readonly props: DismissDocumentOfferProps) {
    super();
  }
}
