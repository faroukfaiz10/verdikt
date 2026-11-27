import { Injectable } from "@nestjs/common";
import { type IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { FileKindDomainService } from "@repo/core/modules/document/domain/services/file-kind/file-kind.domain-service";
import { CheckPathsQuery } from "@repo/core/modules/document/queries/check-paths/check-paths.query";
import type { CheckPathsResponseDto } from "@repo/core/modules/document/queries/check-paths/check-paths.response.dto";
import { WorktreeService } from "@repo/core/modules/worktree/worktree.service";

@QueryHandler(CheckPathsQuery)
@Injectable()
export class CheckPathsQueryHandler implements IQueryHandler<CheckPathsQuery> {
  public constructor(
    private readonly worktrees: WorktreeService,
    private readonly kinds: FileKindDomainService,
  ) {}

  public async execute({
    props,
  }: CheckPathsQuery): Promise<CheckPathsResponseDto> {
    const heads = await this.worktrees.probeFiles(props.taskId, {
      paths: props.paths,
      sniffBytes: this.kinds.sniffBytes,
    });
    return {
      paths: props.paths.map((path, index) => {
        const head = heads[index] ?? null;
        return { path, kind: head === null ? null : this.kinds.of(path, head) };
      }),
    };
  }
}
