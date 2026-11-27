import { Injectable } from "@nestjs/common";
import { CommandHandler, type ICommandHandler } from "@nestjs/cqrs";
import { DismissDocumentOfferCommand } from "@repo/core/modules/document/commands/dismiss-document-offer/dismiss-document-offer.command";
import { OutsideDocumentService } from "@repo/core/modules/document/services/outside-document/outside-document.service";

@CommandHandler(DismissDocumentOfferCommand)
@Injectable()
export class DismissDocumentOfferCommandHandler implements ICommandHandler<DismissDocumentOfferCommand> {
  public constructor(private readonly outside: OutsideDocumentService) {}

  public async execute({ props }: DismissDocumentOfferCommand): Promise<void> {
    await this.outside.dismiss(props.taskId, props.path);
  }
}
