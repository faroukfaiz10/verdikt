import type { Kysely } from "kysely";

export const HEALTH_DB = Symbol("HEALTH_DB");

export type HealthDb = Kysely<unknown>;
