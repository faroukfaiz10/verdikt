import { Command } from "@nestjs/cqrs";
import type { OpenFileResponseDto } from "@repo/core/modules/open-in/commands/open-file/open-file.response.dto";

export interface OpenFileProps {
  taskId: string;
  path: string;
}

export class OpenFileCommand extends Command<OpenFileResponseDto> {
  public constructor(public readonly props: OpenFileProps) {
    super();
  }
}
