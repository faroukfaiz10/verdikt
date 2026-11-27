import type { SyncDocumentKind } from "@repo/server-contract/document-path";

export interface ReadDocumentResponseDto {
  kind: SyncDocumentKind;
  bytes: Uint8Array;
}
