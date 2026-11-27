import type { ModuleTables } from "@repo/core/modules/database/database.module";
import type { Kysely } from "kysely";

export const AUTH_DB = Symbol("AUTH_DB");

export type AuthDb = Kysely<ModuleTables<"server_setting">>;
