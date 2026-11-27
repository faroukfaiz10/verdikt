import type { ModuleTables } from "@repo/core/modules/database/database.module";
import type { Kysely } from "kysely";

export const SESSION_DB = Symbol("SESSION_DB");

export type SessionDb = Kysely<
  ModuleTables<"session" | "session_event" | "session_screen">
>;
