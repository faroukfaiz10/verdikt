import type { ModuleTables } from "@repo/core/modules/database/database.module";
import type { Kysely } from "kysely";

export const DOCUMENT_DB = Symbol("DOCUMENT_DB");

export type DocumentDb = Kysely<
  ModuleTables<
    | "outside_document"
    | "document"
    | "document_outbox"
    | "document_outbox_target"
    | "document_file"
  >
>;
