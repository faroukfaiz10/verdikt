import type { ModuleTables } from "@repo/core/modules/database/database.module";
import type { Kysely } from "kysely";

export const REPO_DB = Symbol("REPO_DB");

export type RepoDb = Kysely<ModuleTables<"repo">>;
