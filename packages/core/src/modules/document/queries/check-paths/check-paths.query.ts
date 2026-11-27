import { Query } from "@nestjs/cqrs";
import type { CheckPathsResponseDto } from "@repo/core/modules/document/queries/check-paths/check-paths.response.dto";

export interface CheckPathsProps {
  taskId: string;
  paths: string[];
}

export class CheckPathsQuery extends Query<CheckPathsResponseDto> {
  public constructor(public readonly props: CheckPathsProps) {
    super();
  }
}
