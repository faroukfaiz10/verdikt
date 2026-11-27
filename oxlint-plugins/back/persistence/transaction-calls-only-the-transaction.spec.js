import { suite } from "../../kit/cases.js";
import { transactionCallsOnlyTheTransaction as rule } from "./transaction-calls-only-the-transaction.js";

const file =
  "/work/verdikt/packages/core/src/modules/tasks/database/task/task.repository.ts";
const says = {
  other: /awaits something other than a query on `trx`/,
  outer: /`this\.db` is the connection this transaction was opened on/,
  controlled: /`startTransaction\(\)` returns a transaction/,
};

function repository(...body) {
  return [
    "export class TaskRepository {",
    "  async save(rows) {",
    ...body.map((line) => `    ${line}`),
    "  }",
    "}",
  ].join("\n");
}

suite(rule, {
  accepts: [
    {
      title: "the repository awaits queries on the transaction",
      file,
      source: repository(
        "await this.db.transaction().execute(async (trx) => {",
        '  await trx.insertInto("task").values(rows).execute();',
        '  await trx.updateTable("board").set({ size: rows.length }).execute();',
        "});",
      ),
    },
    {
      title: "the repository returns a query on the transaction",
      file,
      source: repository(
        "return this.db.transaction().execute(async (trx) =>",
        '  trx.deleteFrom("task").executeTakeFirst(),',
        ");",
      ),
    },
    {
      title: "the repository runs raw sql through the transaction",
      file,
      source: repository(
        "await this.db.transaction().execute(async (trx) => {",
        "  await sql`delete from task`.execute(trx);",
        "});",
      ),
    },
    {
      title: "the repository maps rows synchronously inside the transaction",
      file,
      source: repository(
        "await this.db.transaction().setIsolationLevel('serializable').execute(async (trx) => {",
        "  const values = rows.map((row) => this.mapper.toPersistence(row));",
        '  await trx.insertInto("task").values(values).execute();',
        "});",
      ),
    },
    {
      title:
        "a spec holds a transaction open while a migration waits for its lock",
      file: file.replace(".repository.ts", ".repository.spec.ts"),
      source: repository(
        "await this.db.transaction().execute(async (trx) => {",
        "  await expect(migrator.migrateToLatest()).rejects.toThrow(/lock/);",
        "});",
      ),
    },
    {
      title: "a file outside packages/core",
      file: "/work/verdikt/packages/db/src/migrator/database-migrator.ts",
      source: repository(
        "await this.db.transaction().execute(async (trx) => {",
        "  await fetch('https://example.com');",
        "});",
      ),
    },
  ],
  rejects: [
    {
      title: "the transaction awaits the network",
      file,
      source: repository(
        "await this.db.transaction().execute(async (trx) => {",
        '  await trx.insertInto("task").values(rows).execute();',
        "  await fetch('https://example.com');",
        "});",
      ),
      problems: [{ says: says.other, line: 5, column: 13 }],
    },
    {
      title: "the transaction queries the outer connection",
      file,
      source: repository(
        "await this.db.transaction().execute(async (trx) => {",
        '  const count = await this.db.selectFrom("task").execute();',
        '  await trx.insertInto("task").values(rows).execute();',
        "});",
      ),
      problems: [{ says: says.outer, line: 4, column: 27 }],
    },
    {
      title:
        "the transaction hands itself to a helper that could await anything",
      file,
      source: repository(
        "await this.db.transaction().execute(async (trx) => {",
        "  await this.insertAll(trx, rows);",
        "});",
      ),
      problems: [{ says: says.other }],
    },
    {
      title: "the transaction returns a promise that is not a query",
      file,
      source: repository(
        "await this.db.transaction().execute(async (trx) => this.events.publish(rows));",
      ),
      problems: [{ says: says.other }],
    },
    {
      title: "the transaction awaits several queries at once",
      file,
      source: repository(
        "await this.db.transaction().execute(async (trx) => {",
        '  await Promise.all(rows.map((row) => trx.insertInto("task").values(row).execute()));',
        "});",
      ),
      problems: [{ says: says.other }],
    },
    {
      title: "the repository opens a controlled transaction",
      file,
      source: repository(
        "const trx = await this.db.startTransaction().execute();",
      ),
      problems: [{ says: says.controlled }],
    },
  ],
});
