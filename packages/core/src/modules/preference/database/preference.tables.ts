import type { ModuleTables } from "@repo/core/modules/database/database.module";
import type { Kysely } from "kysely";

export const PREFERENCE_DB = Symbol("PREFERENCE_DB");

export type PreferenceDb = Kysely<ModuleTables<"preference">>;
