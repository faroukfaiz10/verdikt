import type { AggregateID } from "@repo/core/libs/ddd/entity.base";

type PageFields<Item> = {
  readonly data: readonly Item[];
  readonly page: number;
  readonly limit: number;
  readonly count: number;
};

export class Paginated<Item> implements PageFields<Item> {
  public readonly data: readonly Item[];

  public readonly page: number;

  public readonly limit: number;

  public readonly count: number;

  public constructor(fields: PageFields<Item>) {
    this.data = fields.data;
    this.page = fields.page;
    this.limit = fields.limit;
    this.count = fields.count;
  }
}

export interface RepositoryPort<Aggregate> {
  findAll(): Promise<Aggregate[]>;
  getById(id: AggregateID): Promise<Aggregate | null>;
  save(aggregate: Aggregate | readonly Aggregate[]): Promise<void>;
  delete(aggregate: Aggregate): Promise<boolean>;
}
