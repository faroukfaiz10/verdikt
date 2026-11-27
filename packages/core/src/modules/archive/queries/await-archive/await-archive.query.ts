import { Query } from "@nestjs/cqrs";
import type { AwaitArchiveResponseDto } from "@repo/core/modules/archive/queries/await-archive/await-archive.response.dto";

export interface AwaitArchiveProps {
  taskId: string;
}

export class AwaitArchiveQuery extends Query<AwaitArchiveResponseDto> {
  public constructor(public readonly props: AwaitArchiveProps) {
    super();
  }
}
