import type { Entity } from "@repo/core/libs/ddd/entity.base";
import type { Insertable, Selectable } from "kysely";

type SomeEntity = Entity<object>;

export interface PersistenceMapper<Model extends SomeEntity, Table> {
  toDomain(row: Selectable<Table>): Model;
  toPersistence(model: Model): Insertable<Table>;
}

export interface Mapper<
  Model extends SomeEntity,
  Table,
  Dto,
> extends PersistenceMapper<Model, Table> {
  toResponse(model: Model): Dto;
}
