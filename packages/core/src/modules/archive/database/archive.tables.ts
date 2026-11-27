import type { ModuleTables } from "@repo/core/modules/database/database.module";
import type { Kysely } from "kysely";

export const ARCHIVE_DB = Symbol("ARCHIVE_DB");

export type ArchiveDb = Kysely<ModuleTables<"archive_run" | "restore_run">>;
