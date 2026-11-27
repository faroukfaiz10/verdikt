import type { LinkKind } from "@repo/server-contract/links.contract";

import type { LinkTokenVO } from "~/accounts/domain/link/link-token.vo";
import type { LinkAggregate } from "~/accounts/domain/link/link.aggregate";

const LINK_PAGE = {
  invite: "invite",
  reset: "reset",
  "first-admin": "invite",
} as const satisfies Record<LinkKind, string>;

export interface IssuedLink {
  id: string;
  url: string;
  expiresAt: Date;
}

export class LinkUrl {
  public constructor(private readonly publicUrl: string) {}

  public issued(link: LinkAggregate, token: LinkTokenVO): IssuedLink {
    return {
      id: link.id,
      url: `${this.publicUrl}/${LINK_PAGE[link.kind]}/${token.value}`,
      expiresAt: link.expiresAt,
    };
  }
}
