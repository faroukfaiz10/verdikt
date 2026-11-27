import type { PersistenceMapper } from "@repo/core/libs/ddd/mapper.interface";
import { PortRangeAggregate } from "@repo/core/modules/port/domain/port-range/port-range.aggregate";
import type { PortRangeTable } from "@repo/db/sqlite/tables/port-range.table";
import type { Insertable, Selectable } from "kysely";

export class PortRangeMapper implements PersistenceMapper<
  PortRangeAggregate,
  PortRangeTable
> {
  public toDomain(row: Selectable<PortRangeTable>): PortRangeAggregate {
    return new PortRangeAggregate({
      id: row.task_id,
      props: { base: row.base },
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    });
  }

  public toPersistence(range: PortRangeAggregate): Insertable<PortRangeTable> {
    return {
      task_id: range.taskId,
      base: range.base,
      created_at: range.createdAt,
      updated_at: range.updatedAt,
    };
  }
}
