import { Injectable } from "@nestjs/common";
import { CommandHandler, type ICommandHandler } from "@nestjs/cqrs";
import { AddDocumentCommand } from "@repo/core/modules/document/commands/add-document/add-document.command";
import { OutsideDocumentService } from "@repo/core/modules/document/services/outside-document/outside-document.service";

@CommandHandler(AddDocumentCommand)
@Injectable()
export class AddDocumentCommandHandler implements ICommandHandler<AddDocumentCommand> {
  public constructor(private readonly outside: OutsideDocumentService) {}

  public async execute({ props }: AddDocumentCommand): Promise<void> {
    await this.outside.add(props.taskId, props.path);
  }
}
