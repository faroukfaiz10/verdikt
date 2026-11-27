import { Inject, Injectable } from "@nestjs/common";
import { type IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import {
  SHARED_FOLDER_REPOSITORY,
  type SharedFolderRepositoryPort,
} from "@repo/core/modules/team/database/shared-folder/shared-folder.repository.port";
import { ListSharedFoldersQuery } from "@repo/core/modules/team/queries/list-shared-folders/list-shared-folders.query";
import type { ListSharedFoldersResponseDto } from "@repo/core/modules/team/queries/list-shared-folders/list-shared-folders.response.dto";

@QueryHandler(ListSharedFoldersQuery)
@Injectable()
export class ListSharedFoldersQueryHandler implements IQueryHandler<ListSharedFoldersQuery> {
  public constructor(
    @Inject(SHARED_FOLDER_REPOSITORY)
    private readonly folders: SharedFolderRepositoryPort,
  ) {}

  public async execute(): Promise<ListSharedFoldersResponseDto> {
    const folders = await this.folders.findAll();
    return {
      folders: folders.map(({ taskId, memberTaskId, memberName }) => ({
        taskId,
        memberTaskId,
        memberName,
      })),
    };
  }
}
