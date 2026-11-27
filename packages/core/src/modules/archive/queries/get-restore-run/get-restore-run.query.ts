import { Query } from "@nestjs/cqrs";
import type { RestoreRunSnapshotResponseDto } from "@repo/core/modules/archive/queries/get-restore-run/get-restore-run.response.dto";

export interface GetRestoreRunProps {
  taskId: string;
}

export class GetRestoreRunQuery extends Query<RestoreRunSnapshotResponseDto> {
  public constructor(public readonly props: GetRestoreRunProps) {
    super();
  }
}
