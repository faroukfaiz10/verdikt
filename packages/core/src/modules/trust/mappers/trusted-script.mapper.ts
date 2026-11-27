import type { PersistenceMapper } from "@repo/core/libs/ddd/mapper.interface";
import { TrustedScriptAggregate } from "@repo/core/modules/trust/domain/trusted-script/trusted-script.aggregate";
import type { TrustedScriptTable } from "@repo/db/sqlite/tables/trusted-script.table";
import type { Insertable, Selectable } from "kysely";

export class TrustedScriptMapper implements PersistenceMapper<
  TrustedScriptAggregate,
  TrustedScriptTable
> {
  public toDomain(row: Selectable<TrustedScriptTable>): TrustedScriptAggregate {
    return new TrustedScriptAggregate({
      id: row.id,
      props: {
        root: row.root,
        script: row.script,
        fingerprint: row.fingerprint,
        content: row.content,
      },
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    });
  }

  public toPersistence(
    version: TrustedScriptAggregate,
  ): Insertable<TrustedScriptTable> {
    return {
      id: version.id,
      root: version.root,
      script: version.script,
      fingerprint: version.fingerprint,
      content: version.content,
      created_at: version.createdAt,
      updated_at: version.updatedAt,
    };
  }
}
