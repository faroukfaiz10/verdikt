import type { ModuleTables } from "@repo/core/modules/database/database.module";
import type { Kysely } from "kysely";

export const TRUST_DB = Symbol("TRUST_DB");

export type TrustDb = Kysely<ModuleTables<"trusted_script">>;
