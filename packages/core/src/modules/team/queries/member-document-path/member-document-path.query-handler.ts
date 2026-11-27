import { Injectable } from "@nestjs/common";
import { type IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { MemberDocumentPathQuery } from "@repo/core/modules/team/queries/member-document-path/member-document-path.query";
import type { MemberDocumentPathResponseDto } from "@repo/core/modules/team/queries/member-document-path/member-document-path.response.dto";
import { MemberDocumentService } from "@repo/core/modules/team/services/member-document/member-document.service";

@QueryHandler(MemberDocumentPathQuery)
@Injectable()
export class MemberDocumentPathQueryHandler implements IQueryHandler<MemberDocumentPathQuery> {
  public constructor(private readonly memberDocuments: MemberDocumentService) {}

  public async execute({
    props,
  }: MemberDocumentPathQuery): Promise<MemberDocumentPathResponseDto> {
    return { path: await this.memberDocuments.pathOf(props) };
  }
}
