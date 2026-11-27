import { Injectable } from "@nestjs/common";
import { CommandHandler, type ICommandHandler } from "@nestjs/cqrs";
import { RemoveAddedDocumentCommand } from "@repo/core/modules/document/commands/remove-added-document/remove-added-document.command";
import { OutsideDocumentService } from "@repo/core/modules/document/services/outside-document/outside-document.service";

@CommandHandler(RemoveAddedDocumentCommand)
@Injectable()
export class RemoveAddedDocumentCommandHandler implements ICommandHandler<RemoveAddedDocumentCommand> {
  public constructor(private readonly outside: OutsideDocumentService) {}

  public async execute({ props }: RemoveAddedDocumentCommand): Promise<void> {
    await this.outside.removeAdded(props.taskId, props.path);
  }
}
