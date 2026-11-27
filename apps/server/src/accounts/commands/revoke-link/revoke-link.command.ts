import { Command } from "@nestjs/cqrs";

export interface RevokeLinkProps {
  linkId: string;
}

export class RevokeLinkCommand extends Command<void> {
  public constructor(public readonly props: RevokeLinkProps) {
    super();
  }
}
