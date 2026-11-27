import { Query } from "@nestjs/cqrs";

import type { ListTaskDocumentsResponseDto } from "~/documents/queries/list-task-documents/list-task-documents.response.dto";

export interface ListTaskDocumentsProps {
  memberId: string;
  taskId: string;
}

export class ListTaskDocumentsQuery extends Query<ListTaskDocumentsResponseDto> {
  public constructor(public readonly props: ListTaskDocumentsProps) {
    super();
  }
}
