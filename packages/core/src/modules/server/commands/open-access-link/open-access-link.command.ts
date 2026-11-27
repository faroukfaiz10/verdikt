import { Command } from "@nestjs/cqrs";
import type { AccessLinkTarget } from "@repo/core/modules/server/services/access-link/access-link.types";
import type { AppLinkKind } from "@repo/server-contract/app-link";

export interface OpenAccessLinkProps {
  kind: AppLinkKind;
  server: string;
  token: string;
}

export class OpenAccessLinkCommand extends Command<AccessLinkTarget> {
  public constructor(public readonly props: OpenAccessLinkProps) {
    super();
  }
}
