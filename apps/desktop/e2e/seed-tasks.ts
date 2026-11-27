import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

const LOCAL_IDENTITY = "localIdentity";

type Identity = { orgId: string; owner: string };

function isIdentity(value: unknown): value is Identity {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof Reflect.get(value, "orgId") === "string" &&
    typeof Reflect.get(value, "owner") === "string"
  );
}

function localIdentityOf(database: DatabaseSync, at: string): Identity {
  const row = database
    .prepare("select value from preference where name = ?")
    .get(LOCAL_IDENTITY);
  const stored: unknown =
    typeof row?.value === "string" ? JSON.parse(row.value) : null;
  const value: unknown =
    typeof stored === "object" && stored !== null
      ? Reflect.get(stored, "value")
      : null;
  if (isIdentity(value)) {
    return value;
  }
  const minted = { orgId: randomUUID(), owner: randomUUID() };
  database
    .prepare(
      "insert into preference (name, value, created_at, updated_at) values (?, ?, ?, ?)",
    )
    .run(LOCAL_IDENTITY, JSON.stringify({ v: 1, value: minted }), at, at);
  return minted;
}

export function seedArchivedTasks(
  userData: string,
  { count, titleOf }: { count: number; titleOf: (index: number) => string },
): string[] {
  const database = new DatabaseSync(join(userData, "app.db"));
  try {
    const at = new Date().toISOString();
    const { orgId, owner } = localIdentityOf(database, at);
    const insert = database.prepare(
      "insert into task (id, org_id, owner, created_at, updated_at, title, repo_name, position, state, archived_at) values (?, ?, ?, ?, ?, ?, ?, ?, 'archived', ?)",
    );
    const ids = Array.from({ length: count }, () => randomUUID());
    database.exec("begin");
    for (const [index, id] of ids.entries()) {
      insert.run(
        id,
        orgId,
        owner,
        at,
        at,
        titleOf(index),
        "platform",
        index,
        at,
      );
    }
    database.exec("commit");
    return ids;
  } finally {
    database.close();
  }
}
