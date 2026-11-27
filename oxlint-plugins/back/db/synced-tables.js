import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { readStringLiteral } from "../../kit/ast.js";
import {
  calledMethod,
  locateMigration,
  migrationFileName,
  receiverCalls,
} from "./db-file.js";

const createMethods = new Set(["createTable"]);
const tableMethods = new Set(["createTable", "alterTable"]);
const syncedTableSource =
  /\.addTo\(\s*[\w$]+\.schema\s*\.createTable\(\s*(["'`])([^"'`]+)\1/g;

export function syncedTableOf(addTo) {
  if (calledMethod(addTo) !== "addTo") return undefined;
  const [table] = addTo.arguments;
  if (table?.type !== "CallExpression") return null;
  return namedTable([...receiverCalls(table), table], createMethods);
}

export function tableOf(call) {
  for (const receiver of receiverCalls(call)) {
    const method = calledMethod(receiver);
    if (method === "addTo") return syncedTableOf(receiver);
    if (tableMethods.has(method)) return namedTable([receiver], tableMethods);
  }
  return null;
}

export function enclosingCall(node, methods) {
  let child = node;
  let current = node.parent;
  while (current !== undefined && current !== null) {
    if (
      current.type === "CallExpression" &&
      methods.includes(calledMethod(current)) &&
      current.arguments.includes(child)
    )
      return current;
    child = current;
    current = current.parent;
  }
  return null;
}

export function watchSyncedTables(context, check) {
  const migration = locateMigration(context.filename);
  if (migration === null) return {};
  const calls = [];
  return {
    CallExpression(node) {
      calls.push(node);
    },
    "Program:exit"() {
      const synced = new Set(readSiblingSyncedTables(migration));
      for (const call of calls) {
        const table = syncedTableOf(call);
        if (typeof table === "string") synced.add(table);
      }
      check({ calls, synced, migration });
    },
  };
}

function namedTable(calls, methods) {
  const named = calls.find((call) => methods.has(calledMethod(call)));
  return named === undefined ? null : readStringLiteral(named.arguments[0]);
}

function readSiblingSyncedTables({ sourceDirectory, dialect, fileName }) {
  const folder = join(sourceDirectory, dialect, "migrations");
  if (!existsSync(folder)) return [];
  return readdirSync(folder)
    .filter((name) => name !== fileName && migrationFileName.test(name))
    .flatMap((name) =>
      [
        ...readFileSync(join(folder, name), "utf8").matchAll(syncedTableSource),
      ].map((match) => match[2]),
    );
}
