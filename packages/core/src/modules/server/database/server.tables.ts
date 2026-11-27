import type { ModuleTables } from "@repo/core/modules/database/database.module";
import type { Kysely } from "kysely";

export const SERVER_DB = Symbol("SERVER_DB");

export type ServerDb = Kysely<ModuleTables<"member_directory">>;
