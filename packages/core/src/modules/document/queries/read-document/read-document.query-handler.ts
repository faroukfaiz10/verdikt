import { Injectable } from "@nestjs/common";
import { type IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { ReadDocumentQuery } from "@repo/core/modules/document/queries/read-document/read-document.query";
import type { FileContentResponseDto } from "@repo/core/modules/document/queries/read-document/read-document.response.dto";
import { FileContentService } from "@repo/core/modules/document/services/file-content/file-content.service";

@QueryHandler(ReadDocumentQuery)
@Injectable()
export class ReadDocumentQueryHandler implements IQueryHandler<ReadDocumentQuery> {
  public constructor(private readonly files: FileContentService) {}

  public execute({
    props,
  }: ReadDocumentQuery): Promise<FileContentResponseDto | null> {
    return this.files.read(props.taskId, { document: props.name });
  }
}
