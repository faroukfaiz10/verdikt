import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { moduleSourceVisitors } from "../../kit/module-sources.js";
import {
  isInDatabaseModule,
  locateInCore,
  moduleOfSource,
} from "./core-source.js";

const WHOLE_DATABASE =
  /^@repo\/db\/(?:synced\/synced|sqlite\/sqlite|postgres\/postgres)\.database$/;
const TABLE_TYPE =
  /^@repo\/db\/(?:synced|sqlite|postgres)\/tables\/([a-z0-9-]+)\.table$/;
const CLAIMED_TABLES = /ModuleTables<([^>]*)>/g;
const TABLE_NAME = /["']([a-z0-9_]+)["']/g;

export const moduleImportsOnlyItsTables = {
  id: "module-imports-only-its-tables",
  meta: {
    type: "problem",
    docs: {
      description:
        "Let a module import the types of the tables its database/<module>.tables.ts claims and no others, and let each table be claimed by one module.",
    },
    schema: [],
  },
  create(context) {
    const place = locateInCore(context.filename);
    if (
      place === null ||
      place.moduleName === null ||
      isInDatabaseModule(place)
    )
      return {};
    const modulesDirectory = join(place.sourceDirectory, "modules");
    const own = place.moduleName;
    const ownTablesFile = `${own}.tables.ts`;
    const isOwnTablesFile =
      place.folders.length === 3 &&
      place.folders[2] === "database" &&
      place.fileName === ownTablesFile;
    return {
      ...moduleSourceVisitors((node, source) => {
        const problem = judgeSource({
          source,
          own,
          claimed: () => claimedTables(modulesDirectory, own),
          target: moduleOfSource(source, context.filename, place),
        });
        if (problem !== null) context.report({ node, message: problem });
      }),
      TSTypeReference(node) {
        if (!isOwnTablesFile || readTypeName(node) !== "ModuleTables") return;
        for (const literal of tableLiterals(node)) {
          const owner = otherOwner({
            modulesDirectory,
            own,
            table: literal.literal.value,
          });
          if (owner === null) continue;
          context.report({
            node: literal,
            message: `\`${literal.literal.value}\` is already claimed by the \`${owner}\` module. A table has one module that writes it, so its rows have one owner and one place to change (ADR-0017). Ask \`${owner}\` through its service or a query instead of claiming the table here.`,
          });
        }
      },
    };
  },
};

function judgeSource({ source, own, claimed, target }) {
  if (WHOLE_DATABASE.test(source)) {
    return `\`${source}\` is the type of the whole database, every table of every module. Only \`modules/database\` uses it: claim the tables this module owns in \`database/${own}.tables.ts\` with \`ModuleTables<"table" | ...>\`, and import the type of each of those tables from its own file (ADR-0017).`;
  }
  const table = TABLE_TYPE.exec(source)?.[1]?.replaceAll("-", "_");
  if (table !== undefined && !claimed().has(table)) {
    return `\`${table}\` is not one of the tables \`database/${own}.tables.ts\` claims, so this module may not read its type. A module touches only its own tables (ADR-0017): claim \`${table}\` there if this module owns it, or ask the module that owns it through its service.`;
  }
  if (
    target !== null &&
    target.moduleName !== own &&
    target.rest.length === 2 &&
    target.rest[0] === "database" &&
    target.rest[1] === `${target.moduleName}.tables`
  ) {
    return `\`${source}\` is the tables file of the \`${target.moduleName}\` module. Its tables and its token are that module's alone (ADR-0017): ask \`${target.moduleName}\` through its service or a query instead.`;
  }
  return null;
}

function claimedTables(modulesDirectory, moduleName) {
  return readClaims(
    join(modulesDirectory, moduleName, "database", `${moduleName}.tables.ts`),
  );
}

function otherOwner({ modulesDirectory, own, table }) {
  if (!existsSync(modulesDirectory)) return null;
  for (const entry of readdirSync(modulesDirectory, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name === own) continue;
    if (claimedTables(modulesDirectory, entry.name).has(table))
      return entry.name;
  }
  return null;
}

function readClaims(path) {
  if (!existsSync(path)) return new Set();
  const text = readFileSync(path, "utf8");
  const tables = new Set();
  for (const [, union = ""] of text.matchAll(CLAIMED_TABLES)) {
    for (const [, name] of union.matchAll(TABLE_NAME)) tables.add(name);
  }
  return tables;
}

function readTypeName(node) {
  return node.typeName?.type === "Identifier" ? node.typeName.name : null;
}

function tableLiterals(node) {
  const [argument] = node.typeArguments?.params ?? [];
  const members =
    argument?.type === "TSUnionType" ? argument.types : [argument];
  return members.filter(
    (member) =>
      member?.type === "TSLiteralType" &&
      typeof member.literal.value === "string",
  );
}
