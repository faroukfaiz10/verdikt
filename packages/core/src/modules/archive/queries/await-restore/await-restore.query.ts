import { Query } from "@nestjs/cqrs";
import type { AwaitRestoreResponseDto } from "@repo/core/modules/archive/queries/await-restore/await-restore.response.dto";

export interface AwaitRestoreProps {
  taskId: string;
}

export class AwaitRestoreQuery extends Query<AwaitRestoreResponseDto> {
  public constructor(public readonly props: AwaitRestoreProps) {
    super();
  }
}
