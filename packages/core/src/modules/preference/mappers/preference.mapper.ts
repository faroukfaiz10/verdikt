import type { PersistenceMapper } from "@repo/core/libs/ddd/mapper.interface";
import { ArgumentInvalidException } from "@repo/core/libs/exceptions/exception";
import { PreferenceAggregate } from "@repo/core/modules/preference/domain/preference/preference.aggregate";
import {
  isPreferenceName,
  PREFERENCE_CATALOG,
  type PreferenceName,
} from "@repo/core/modules/preference/domain/preference/preference.catalog";
import type { PreferenceTable } from "@repo/db/sqlite/tables/preference.table";
import type { Insertable, Selectable } from "kysely";

function knownName(name: string): PreferenceName {
  if (!isPreferenceName(name)) {
    throw new ArgumentInvalidException(`no preference is called ${name}`);
  }
  return name;
}

export class PreferenceMapper implements PersistenceMapper<
  PreferenceAggregate,
  PreferenceTable
> {
  public toDomain(row: Selectable<PreferenceTable>): PreferenceAggregate {
    const name = knownName(row.name);
    return new PreferenceAggregate({
      id: name,
      props: { name, value: PREFERENCE_CATALOG[name].decode(row.value) },
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    });
  }

  public toPersistence(
    preference: PreferenceAggregate,
  ): Insertable<PreferenceTable> {
    return {
      name: preference.name,
      value: preference.encoded(),
      created_at: preference.createdAt,
      updated_at: preference.updatedAt,
    };
  }
}
