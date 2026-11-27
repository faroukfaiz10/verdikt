import { Query } from "@nestjs/cqrs";

import type { PullChangesResponseDto } from "~/sync/queries/pull-changes/pull-changes.response.dto";

export interface PullChangesProps {
  memberId: string;
  after: number;
  limit: number;
}

export class PullChangesQuery extends Query<PullChangesResponseDto> {
  public constructor(public readonly props: PullChangesProps) {
    super();
  }
}
