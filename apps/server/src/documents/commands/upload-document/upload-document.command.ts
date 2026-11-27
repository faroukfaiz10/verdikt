import { Command } from "@nestjs/cqrs";

import type { UploadDocumentResponseDto } from "~/documents/commands/upload-document/upload-document.response.dto";

export interface UploadDocumentProps {
  hash: string;
  bytes: Uint8Array;
}

export class UploadDocumentCommand extends Command<UploadDocumentResponseDto> {
  public constructor(public readonly props: UploadDocumentProps) {
    super();
  }
}
