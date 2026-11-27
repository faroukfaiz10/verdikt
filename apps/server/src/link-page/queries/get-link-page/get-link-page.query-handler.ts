import { Injectable } from "@nestjs/common";
import { type IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { CoreConfigService } from "@repo/core/modules/config/config.service";
import type { AppLinkKind } from "@repo/server-contract/app-link";
import { LINK_TOKEN_PATTERN } from "@repo/server-contract/links.contract";

import { LinkPageChannels } from "~/link-page/link-page.channels";
import {
  type AccessLinkPageKind,
  LinkPageTemplate,
} from "~/link-page/link-page.template";
import { GetLinkPageQuery } from "~/link-page/queries/get-link-page/get-link-page.query";
import type { GetLinkPageResponseDto } from "~/link-page/queries/get-link-page/get-link-page.response.dto";

const APP_LINK_KIND = {
  invite: "join",
  reset: "reset",
} as const satisfies Record<AccessLinkPageKind, AppLinkKind>;

@QueryHandler(GetLinkPageQuery)
@Injectable()
export class GetLinkPageQueryHandler implements IQueryHandler<GetLinkPageQuery> {
  readonly #template = new LinkPageTemplate();

  readonly #channels = new LinkPageChannels();

  public constructor(private readonly config: CoreConfigService) {}

  public execute({
    props,
  }: GetLinkPageQuery): Promise<GetLinkPageResponseDto | null> {
    if (!LINK_TOKEN_PATTERN.test(props.token)) {
      return Promise.resolve(null);
    }
    const link = {
      kind: APP_LINK_KIND[props.kind],
      server: this.config.getPublicUrl(),
      token: props.token,
    };
    return Promise.resolve(
      this.#template.render({
        kind: props.kind,
        organizationName: this.config.getOrganizationName(),
        ...this.#channels.links(this.config, (codec) => codec.build(link)),
      }),
    );
  }
}
