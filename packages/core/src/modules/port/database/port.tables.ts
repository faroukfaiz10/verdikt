import type { ModuleTables } from "@repo/core/modules/database/database.module";
import type { Kysely } from "kysely";

export const PORT_DB = Symbol("PORT_DB");

export type PortDb = Kysely<ModuleTables<"port_range">>;
