import { Injectable } from "@nestjs/common";
import { type IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { ListDocumentsQuery } from "@repo/core/modules/document/queries/list-documents/list-documents.query";
import type { ListDocumentsResponseDto } from "@repo/core/modules/document/queries/list-documents/list-documents.response.dto";
import { DocumentListService } from "@repo/core/modules/document/services/document-list/document-list.service";

@QueryHandler(ListDocumentsQuery)
@Injectable()
export class ListDocumentsQueryHandler implements IQueryHandler<ListDocumentsQuery> {
  public constructor(private readonly documents: DocumentListService) {}

  public execute({
    props,
  }: ListDocumentsQuery): Promise<ListDocumentsResponseDto> {
    return this.documents.read(props.taskId);
  }
}
