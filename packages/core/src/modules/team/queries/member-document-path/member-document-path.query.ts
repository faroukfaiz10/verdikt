import { Query } from "@nestjs/cqrs";
import type { MemberDocumentPathResponseDto } from "@repo/core/modules/team/queries/member-document-path/member-document-path.response.dto";

export interface MemberDocumentPathProps {
  taskId: string;
  path: string;
}

export class MemberDocumentPathQuery extends Query<MemberDocumentPathResponseDto> {
  public constructor(public readonly props: MemberDocumentPathProps) {
    super();
  }
}
