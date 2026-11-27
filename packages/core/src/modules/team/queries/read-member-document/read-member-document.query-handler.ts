import { Injectable } from "@nestjs/common";
import { type IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { ReadMemberDocumentQuery } from "@repo/core/modules/team/queries/read-member-document/read-member-document.query";
import type { ReadMemberDocumentResponseDto } from "@repo/core/modules/team/queries/read-member-document/read-member-document.response.dto";
import { MemberDocumentService } from "@repo/core/modules/team/services/member-document/member-document.service";

@QueryHandler(ReadMemberDocumentQuery)
@Injectable()
export class ReadMemberDocumentQueryHandler implements IQueryHandler<ReadMemberDocumentQuery> {
  public constructor(private readonly memberDocuments: MemberDocumentService) {}

  public execute({
    props,
  }: ReadMemberDocumentQuery): Promise<ReadMemberDocumentResponseDto | null> {
    return this.memberDocuments.read(props);
  }
}
