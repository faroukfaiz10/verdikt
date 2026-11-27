import type { AggregateID } from "@repo/core/libs/ddd/entity.base";

export interface RepositoryPort<Aggregate> {
  findAll(): Promise<Aggregate[]>;
  getById(id: AggregateID): Promise<Aggregate | null>;
  save(aggregate: Aggregate | readonly Aggregate[]): Promise<void>;
  delete(aggregate: Aggregate): Promise<boolean>;
}
