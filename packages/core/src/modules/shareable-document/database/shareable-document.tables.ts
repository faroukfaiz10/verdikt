import type { ModuleTables } from "@repo/core/modules/database/database.module";
import type { Kysely } from "kysely";

export const SHAREABLE_DOCUMENT_DB = Symbol("SHAREABLE_DOCUMENT_DB");

export type ShareableDocumentDb = Kysely<
  ModuleTables<
    "document" | "document_outbox" | "document_outbox_target" | "document_file"
  >
>;
