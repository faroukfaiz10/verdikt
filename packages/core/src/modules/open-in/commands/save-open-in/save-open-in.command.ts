import { Command } from "@nestjs/cqrs";
import type { OpenInItem } from "@repo/core/modules/open-in/domain/open-in/open-in.types";

export interface SaveOpenInProps {
  items: OpenInItem[];
}

export class SaveOpenInCommand extends Command<void> {
  public constructor(public readonly props: SaveOpenInProps) {
    super();
  }
}
