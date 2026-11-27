import type { RepositoryPort } from "@repo/core/libs/ddd/repository.port";
import type { PortRangeAggregate } from "@repo/core/modules/port/domain/port-range/port-range.aggregate";

export const PORT_RANGE_REPOSITORY = Symbol("PORT_RANGE_REPOSITORY");

export interface ClaimPortRange {
  taskId: string;
  at: Date;
}

export interface PortRangeRepositoryPort extends RepositoryPort<PortRangeAggregate> {
  claim(input: ClaimPortRange): Promise<PortRangeAggregate | null>;
}
