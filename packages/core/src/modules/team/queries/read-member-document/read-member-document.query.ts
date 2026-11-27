import { Query } from "@nestjs/cqrs";
import type { ReadMemberDocumentResponseDto } from "@repo/core/modules/team/queries/read-member-document/read-member-document.response.dto";

export interface ReadMemberDocumentProps {
  taskId: string;
  path: string;
}

export class ReadMemberDocumentQuery extends Query<ReadMemberDocumentResponseDto | null> {
  public constructor(public readonly props: ReadMemberDocumentProps) {
    super();
  }
}
