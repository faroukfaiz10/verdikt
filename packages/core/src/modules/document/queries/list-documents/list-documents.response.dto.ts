import type { DocumentKind } from "@repo/core/modules/document/domain/document/document.types";

export interface DocumentResponseDto {
  name: string;
  path: string;
  kind: DocumentKind;
  title: string;
  excerpt: string;
  modifiedAt: string;
  addedAt: string | null;
  initialPrompt: boolean;
}

export interface DocumentOfferResponseDto {
  path: string;
  modifiedAt: string;
}

export interface ListDocumentsResponseDto {
  documents: DocumentResponseDto[];
  offers: DocumentOfferResponseDto[];
}
