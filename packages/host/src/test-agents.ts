import { rm } from "node:fs/promises";
import { setTimeout as sleep } from "node:timers/promises";

import type { LoggingService } from "@repo/core/modules/logging/logging.service";
import type { ProcessService } from "@repo/core/modules/process/process.service";
import { HOST_ENV } from "@repo/host/host-protocol";
import { type Kysely, sql } from "kysely";

type TestAgent = { command: string; args: string[]; cwd: string };
type TestRejection = { reject: string; when: string | null };
type TestLoad = { sql: string; every: number };
type TestEntry = TestAgent | TestRejection | TestLoad;

export type TestServices = {
  processes: ProcessService;
  database: Kysely<unknown>;
  logger: Pick<LoggingService, "warn">;
  stopping: AbortSignal;
};

const REJECTION_POLL_MS = 50;

function readTestRejection(entry: unknown): TestRejection | null {
  const reject: unknown = Reflect.get(Object(entry), "reject");
  if (reject === undefined) {
    return null;
  }
  const when: unknown = Reflect.get(Object(entry), "when") ?? null;
  if (
    typeof reject !== "string" ||
    !(when === null || typeof when === "string")
  ) {
    throw new TypeError(`${HOST_ENV.testAgents} holds an invalid rejection`);
  }
  return { reject, when };
}

function readTestLoad(entry: unknown): TestLoad | null {
  const query: unknown = Reflect.get(Object(entry), "sql");
  if (query === undefined) {
    return null;
  }
  const every: unknown = Reflect.get(Object(entry), "every");
  if (
    typeof query !== "string" ||
    typeof every !== "number" ||
    !Number.isFinite(every) ||
    every < 0
  ) {
    throw new TypeError(`${HOST_ENV.testAgents} holds an invalid sql load`);
  }
  return { sql: query, every };
}

export function readTestEntries(text: string): TestEntry[] {
  const parsed: unknown = JSON.parse(text);
  if (!Array.isArray(parsed)) {
    throw new TypeError(`${HOST_ENV.testAgents} is not a list`);
  }
  return parsed.map((entry: unknown): TestEntry => {
    const special = readTestRejection(entry) ?? readTestLoad(entry);
    if (special !== null) {
      return special;
    }
    const command: unknown = Reflect.get(Object(entry), "command");
    const args: unknown = Reflect.get(Object(entry), "args");
    const cwd: unknown = Reflect.get(Object(entry), "cwd");
    if (
      typeof command !== "string" ||
      typeof cwd !== "string" ||
      !Array.isArray(args) ||
      !args.every((arg) => typeof arg === "string")
    ) {
      throw new TypeError(`${HOST_ENV.testAgents} holds an invalid agent`);
    }
    return { command, args, cwd };
  });
}

function leaveUnhandled(message: string): void {
  void Promise.reject(new Error(message));
}

async function rejectOnceItExists(
  when: string,
  message: string,
): Promise<void> {
  for (;;) {
    await sleep(REJECTION_POLL_MS, null, { ref: false });
    const removed = await rm(when).then(
      () => true,
      () => false,
    );
    if (removed) {
      leaveUnhandled(message);
      return;
    }
  }
}

function scheduleRejection({ reject, when }: TestRejection): void {
  if (when === null) {
    leaveUnhandled(reject);
    return;
  }
  void rejectOnceItExists(when, reject);
}

async function keepQuerying(
  { database, logger, stopping }: TestServices,
  { sql: query, every }: TestLoad,
): Promise<void> {
  while (!stopping.aborted) {
    await sleep(every, null, { ref: false });
    await sql
      .raw(query)
      .execute(database)
      .catch((error: unknown) => {
        if (!stopping.aborted) {
          logger.warn("test load query failed", { err: error });
        }
      });
  }
}

async function startTestLoad(
  services: TestServices,
  load: TestLoad,
): Promise<void> {
  await sql.raw(load.sql).execute(services.database);
  void keepQuerying(services, load);
}

export async function startTestAgents(
  services: TestServices,
  text: string,
): Promise<void> {
  for (const [index, entry] of readTestEntries(text).entries()) {
    if ("reject" in entry) {
      scheduleRejection(entry);
      continue;
    }
    if ("sql" in entry) {
      await startTestLoad(services, entry);
      continue;
    }
    await services.processes.start({
      ...entry,
      owner: { kind: "session", id: `test-${String(index)}` },
    });
  }
}
