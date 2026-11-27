import type { VisibleDocument } from "~/documents/database/document.repository";

export interface ListTaskDocumentsResponseDto {
  documents: VisibleDocument[];
}
