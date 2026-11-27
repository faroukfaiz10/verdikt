import { Injectable } from "@nestjs/common";
import { type IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { ListOpenInQuery } from "@repo/core/modules/open-in/queries/list-open-in/list-open-in.query";
import type { ListOpenInResponseDto } from "@repo/core/modules/open-in/queries/list-open-in/list-open-in.response.dto";
import { OpenInReaderService } from "@repo/core/modules/open-in/services/open-in-reader/open-in-reader.service";

@QueryHandler(ListOpenInQuery)
@Injectable()
export class ListOpenInQueryHandler implements IQueryHandler<ListOpenInQuery> {
  public constructor(private readonly reader: OpenInReaderService) {}

  public execute(_query: ListOpenInQuery): Promise<ListOpenInResponseDto> {
    return this.reader.read();
  }
}
