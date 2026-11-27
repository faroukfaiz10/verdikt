import {
  AliasNode,
  ColumnNode,
  DeleteQueryNode,
  type FromNode,
  IdentifierNode,
  type Insertable,
  InsertQueryNode,
  type JoinNode,
  type KyselyPlugin,
  type OperationNode,
  OperationNodeTransformer,
  type PluginTransformQueryArgs,
  type PluginTransformResultArgs,
  PrimitiveValueListNode,
  type QueryId,
  type QueryResult,
  ReferenceNode,
  type RootOperationNode,
  type Selectable,
  SelectAllNode,
  type SelectionNode,
  SelectQueryNode,
  TableNode,
  type UnknownRow,
  UpdateQueryNode,
  ValueNode,
} from "kysely";

export type ColumnKind = "text" | "number" | "boolean" | "timestamp" | "json";

export interface ColumnShape {
  readonly kind: ColumnKind;
  readonly nullable: boolean;
  readonly optional: boolean;
}

type KindOf<Value> = [Value] extends [Date]
  ? "timestamp"
  : [Value] extends [boolean]
    ? "boolean"
    : [Value] extends [string]
      ? "text"
      : [Value] extends [number]
        ? "number"
        : [Value] extends [object]
          ? "json"
          : never;

type IsOptional<Row, Column extends PropertyKey> =
  Partial<Pick<Row, Column & keyof Row>> extends Pick<Row, Column & keyof Row>
    ? true
    : false;

export type TableColumns<Table> = {
  readonly [Column in keyof Selectable<Table>]-?: {
    readonly kind: KindOf<Exclude<Selectable<Table>[Column], null>>;
    readonly nullable: null extends Selectable<Table>[Column] ? true : false;
    readonly optional: IsOptional<Insertable<Table>, Column>;
  };
};

export type DatabaseColumns<Database> = {
  readonly [Table in keyof Database]-?: TableColumns<Database[Table]>;
};

export type ColumnsByTable = Readonly<
  Record<string, Readonly<Record<string, ColumnShape>>>
>;

export type DatabaseKind = "postgres" | "sqlite";

type ConvertedKind = "timestamp" | "boolean" | "json";

const DRIVER_RETURNS = {
  postgres: { timestamp: true, boolean: true, json: true },
  sqlite: { timestamp: false, boolean: false, json: false },
} as const satisfies Record<DatabaseKind, Record<ConvertedKind, boolean>>;

type DriverSupport = (typeof DRIVER_RETURNS)[DatabaseKind];

interface Source {
  name: string;
  alias: string;
}

export class ColumnConversionPlugin implements KyselyPlugin {
  readonly #support: DriverSupport;

  readonly #writer: ValueWriter;

  readonly #readers = new WeakMap<QueryId, Map<string, ConvertedKind>>();

  public constructor(
    dialect: DatabaseKind,
    private readonly columns: ColumnsByTable,
  ) {
    this.#support = DRIVER_RETURNS[dialect];
    this.#writer = new ValueWriter(this.#support);
  }

  public transformQuery({
    node,
    queryId,
  }: PluginTransformQueryArgs): RootOperationNode {
    const conversions = this.conversionsOf(node);
    if (conversions.size > 0) {
      this.#readers.set(queryId, conversions);
    }
    return this.#writer.transformNode(node, queryId);
  }

  public transformResult({
    result,
    queryId,
  }: PluginTransformResultArgs): Promise<QueryResult<UnknownRow>> {
    const conversions = this.#readers.get(queryId);
    if (conversions === undefined) {
      return Promise.resolve(result);
    }
    return Promise.resolve({
      ...result,
      rows: result.rows.map((row) => readRow(row, conversions)),
    });
  }

  private conversionsOf(node: RootOperationNode): Map<string, ConvertedKind> {
    const conversions = new Map<string, ConvertedKind>();
    const { sources, selections } = outputOf(node);
    for (const selection of selections) {
      for (const [name, kind] of this.columnsOf(selection.selection, sources)) {
        if (isConverted(kind) && !this.#support[kind]) {
          conversions.set(name, kind);
        }
      }
    }
    return conversions;
  }

  private columnsOf(
    selection: OperationNode,
    sources: Source[],
  ): [string, ColumnKind][] {
    if (SelectAllNode.is(selection)) {
      return sources.flatMap((source) => this.tableColumns(source));
    }
    if (AliasNode.is(selection) && IdentifierNode.is(selection.alias)) {
      const alias = selection.alias.name;
      return this.columnsOf(selection.node, sources)
        .slice(0, 1)
        .map(([, kind]) => [alias, kind]);
    }
    if (ReferenceNode.is(selection)) {
      const named = selection.table?.table.identifier.name;
      const scope =
        named === undefined
          ? sources
          : sources.filter((source) => source.alias === named);
      return SelectAllNode.is(selection.column)
        ? scope.flatMap((source) => this.tableColumns(source))
        : this.columnsOf(selection.column, scope);
    }
    if (ColumnNode.is(selection)) {
      const name = selection.column.name;
      const kinds = new Set(
        sources.flatMap(
          (source) => this.columns[source.name]?.[name]?.kind ?? [],
        ),
      );
      return kinds.size === 1 ? [[name, [...kinds][0] ?? "text"]] : [];
    }
    return [];
  }

  private tableColumns(source: Source): [string, ColumnKind][] {
    return Object.entries(this.columns[source.name] ?? {}).map(
      ([name, shape]) => [name, shape.kind],
    );
  }
}

class ValueWriter extends OperationNodeTransformer {
  public constructor(private readonly support: DriverSupport) {
    super();
  }

  protected override transformValue(
    node: ValueNode,
    queryId?: QueryId,
  ): ValueNode {
    const value = writeValue(node.value, this.support);
    if (value === node.value) {
      return super.transformValue(node, queryId);
    }
    return node.immediate === true
      ? ValueNode.createImmediate(value)
      : ValueNode.create(value);
  }

  protected override transformPrimitiveValueList(
    node: PrimitiveValueListNode,
  ): PrimitiveValueListNode {
    return PrimitiveValueListNode.create(
      node.values.map((value) => writeValue(value, this.support)),
    );
  }
}

function isConverted(kind: ColumnKind): kind is ConvertedKind {
  return kind === "timestamp" || kind === "boolean" || kind === "json";
}

function outputOf(node: RootOperationNode): {
  sources: Source[];
  selections: readonly SelectionNode[];
} {
  if (SelectQueryNode.is(node)) {
    return {
      sources: sourcesOf([...tablesOf(node.from), ...joinedTables(node)]),
      selections: node.selections ?? [],
    };
  }
  if (InsertQueryNode.is(node)) {
    return {
      sources: sourcesOf(node.into === undefined ? [] : [node.into]),
      selections: node.returning?.selections ?? [],
    };
  }
  if (UpdateQueryNode.is(node)) {
    const target = node.table === undefined ? [] : [node.table];
    return {
      sources: sourcesOf([
        ...target,
        ...tablesOf(node.from),
        ...joinedTables(node),
      ]),
      selections: node.returning?.selections ?? [],
    };
  }
  if (DeleteQueryNode.is(node)) {
    return {
      sources: sourcesOf([...tablesOf(node.from), ...joinedTables(node)]),
      selections: node.returning?.selections ?? [],
    };
  }
  return { sources: [], selections: [] };
}

function tablesOf(from: FromNode | undefined): readonly OperationNode[] {
  return from?.froms ?? [];
}

function joinedTables(node: { joins?: readonly JoinNode[] }): OperationNode[] {
  return (node.joins ?? []).map((join) => join.table);
}

function sourcesOf(nodes: readonly OperationNode[]): Source[] {
  return nodes.flatMap((node): Source[] => {
    if (TableNode.is(node)) {
      const name = node.table.identifier.name;
      return [{ name, alias: name }];
    }
    if (
      AliasNode.is(node) &&
      TableNode.is(node.node) &&
      IdentifierNode.is(node.alias)
    ) {
      return [
        { name: node.node.table.identifier.name, alias: node.alias.name },
      ];
    }
    return [];
  });
}

function writeValue(value: unknown, support: DriverSupport): unknown {
  if (value instanceof Date) {
    return support.timestamp ? value : value.toISOString();
  }
  if (typeof value === "boolean") {
    if (support.boolean) {
      return value;
    }
    return value ? 1 : 0;
  }
  if (Array.isArray(value) || isPlainObject(value)) {
    return JSON.stringify(value);
  }
  return value;
}

function isPlainObject(value: unknown): boolean {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function readRow(
  row: UnknownRow,
  conversions: Map<string, ConvertedKind>,
): UnknownRow {
  const converted: UnknownRow = { ...row };
  for (const [name, kind] of conversions) {
    if (Object.hasOwn(converted, name)) {
      converted[name] = readValue(converted[name], kind);
    }
  }
  return converted;
}

function readValue(value: unknown, kind: ConvertedKind): unknown {
  if (kind === "timestamp" && typeof value === "string") {
    return new Date(value);
  }
  if (kind === "boolean" && typeof value === "number") {
    return value !== 0;
  }
  if (kind === "json" && typeof value === "string") {
    const parsed: unknown = JSON.parse(value);
    return parsed;
  }
  return value;
}
