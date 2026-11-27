import type { FileKind } from "@repo/core/modules/document/domain/document/document.types";

export interface FileContentResponseDto {
  kind: FileKind;
  size: number;
  modifiedAt: string;
  content: string | null;
  fingerprint: string | null;
  tooLarge: boolean;
}
