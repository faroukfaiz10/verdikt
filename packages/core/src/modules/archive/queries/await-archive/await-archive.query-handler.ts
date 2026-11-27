import { Injectable } from "@nestjs/common";
import { type IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { ArchiveService } from "@repo/core/modules/archive/archive.service";
import { AwaitArchiveQuery } from "@repo/core/modules/archive/queries/await-archive/await-archive.query";
import type { AwaitArchiveResponseDto } from "@repo/core/modules/archive/queries/await-archive/await-archive.response.dto";

@QueryHandler(AwaitArchiveQuery)
@Injectable()
export class AwaitArchiveQueryHandler implements IQueryHandler<AwaitArchiveQuery> {
  public constructor(private readonly archives: ArchiveService) {}

  public async execute({
    props,
  }: AwaitArchiveQuery): Promise<AwaitArchiveResponseDto> {
    return { outcome: await this.archives.settled(props.taskId) };
  }
}
