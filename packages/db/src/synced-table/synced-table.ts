import type {
  DatabaseKind,
  TableColumns,
} from "@repo/db/table-columns/table-columns";
import {
  type ColumnDefinitionBuilder,
  type ColumnType,
  type CreateIndexBuilder,
  type CreateTableBuilder,
  type SchemaModule,
  sql,
} from "kysely";

export const VISIBILITY = {
  PRIVATE: "private",
  ORGANIZATION: "organization",
} as const;

export type Visibility = (typeof VISIBILITY)[keyof typeof VISIBILITY];

const VISIBILITY_VALUES: readonly Visibility[] = Object.values(VISIBILITY);

function isVisibility(stored: string): stored is Visibility {
  return VISIBILITY_VALUES.some((value) => value === stored);
}

export function readVisibility(stored: string): Visibility {
  return isVisibility(stored) ? stored : VISIBILITY.PRIVATE;
}

type DefaultedColumn<Select> = ColumnType<Select, Select | undefined, Select>;

export interface SyncedTable {
  id: string;
  org_id: string;
  owner: string;
  visibility: DefaultedColumn<string>;
  created_at: DefaultedColumn<Date>;
  updated_at: DefaultedColumn<Date>;
  deleted_at: Date | null;
}

export type SyncedColumn = keyof SyncedTable;

export const SYNCED_TABLE_COLUMNS = {
  id: { kind: "text", nullable: false, optional: false },
  org_id: { kind: "text", nullable: false, optional: false },
  owner: { kind: "text", nullable: false, optional: false },
  visibility: { kind: "text", nullable: false, optional: true },
  created_at: { kind: "timestamp", nullable: false, optional: true },
  updated_at: { kind: "timestamp", nullable: false, optional: true },
  deleted_at: { kind: "timestamp", nullable: true, optional: true },
} as const satisfies TableColumns<SyncedTable>;

const SYNC_INDEX_COLUMNS = ["org_id", "updated_at"] as const;

export class SyncedTableColumns {
  public constructor(private readonly dialect: DatabaseKind) {}

  public addTo<Name extends string, Column extends string>(
    table: CreateTableBuilder<Name, Column>,
  ): CreateTableBuilder<Name, Column | SyncedColumn> {
    const timestamp = this.dialect === "postgres" ? "timestamptz" : "text";
    const now =
      this.dialect === "postgres"
        ? sql`now()`
        : sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`;

    const built = table
      .addColumn("id", "text", (column) => column.primaryKey().notNull())
      .addColumn("org_id", "text", (column) => column.notNull())
      .addColumn("owner", "text", (column) => column.notNull())
      .addColumn("visibility", "text", (column) => this.visibility(column))
      .addColumn("created_at", timestamp, (column) =>
        column.notNull().defaultTo(now),
      )
      .addColumn("updated_at", timestamp, (column) =>
        column.notNull().defaultTo(now),
      )
      .addColumn("deleted_at", timestamp);
    return this.dialect === "sqlite" ? built.modifyEnd(sql`strict`) : built;
  }

  public createSyncIndex(
    schema: SchemaModule,
    table: string,
  ): CreateIndexBuilder<"org_id" | "updated_at"> {
    return schema
      .createIndex(`${table}_sync_index`)
      .on(table)
      .columns([...SYNC_INDEX_COLUMNS]);
  }

  private visibility(column: ColumnDefinitionBuilder): ColumnDefinitionBuilder {
    const defaulted = column.notNull().defaultTo(VISIBILITY.ORGANIZATION);
    if (this.dialect === "sqlite") {
      return defaulted;
    }
    return defaulted.check(
      sql`visibility in (${sql.join(VISIBILITY_VALUES.map((value) => sql.lit(value)))})`,
    );
  }
}
