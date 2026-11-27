import type { FileKind } from "@repo/core/modules/document/domain/document/document.types";

export interface CheckedPathResponseDto {
  path: string;
  kind: FileKind | null;
}

export interface CheckPathsResponseDto {
  paths: CheckedPathResponseDto[];
}
