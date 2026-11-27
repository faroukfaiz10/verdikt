import { Command } from "@nestjs/cqrs";

export interface AcceptAccessLinkProps {
  email: string | null;
  password: string;
}

export class AcceptAccessLinkCommand extends Command<void> {
  public constructor(public readonly props: AcceptAccessLinkProps) {
    super();
  }
}
