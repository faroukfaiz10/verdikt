import { Query } from "@nestjs/cqrs";
import type { FileContentResponseDto } from "@repo/core/modules/document/queries/read-document/read-document.response.dto";

export interface ReadWorktreeFileProps {
  taskId: string;
  path: string;
}

export class ReadWorktreeFileQuery extends Query<FileContentResponseDto | null> {
  public constructor(public readonly props: ReadWorktreeFileProps) {
    super();
  }
}
