import { Query } from "@nestjs/cqrs";
import type { ListDocumentsResponseDto } from "@repo/core/modules/document/queries/list-documents/list-documents.response.dto";

export interface ListDocumentsProps {
  taskId: string;
}

export class ListDocumentsQuery extends Query<ListDocumentsResponseDto> {
  public constructor(public readonly props: ListDocumentsProps) {
    super();
  }
}
