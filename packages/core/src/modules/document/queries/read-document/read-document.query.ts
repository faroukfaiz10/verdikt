import { Query } from "@nestjs/cqrs";
import type { FileContentResponseDto } from "@repo/core/modules/document/queries/read-document/read-document.response.dto";

export interface ReadDocumentProps {
  taskId: string;
  name: string;
}

export class ReadDocumentQuery extends Query<FileContentResponseDto | null> {
  public constructor(public readonly props: ReadDocumentProps) {
    super();
  }
}
