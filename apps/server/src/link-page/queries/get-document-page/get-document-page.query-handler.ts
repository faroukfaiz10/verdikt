import { Injectable } from "@nestjs/common";
import { type IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { CoreConfigService } from "@repo/core/modules/config/config.service";

import { LinkPageChannels } from "~/link-page/link-page.channels";
import { LinkPageTemplate } from "~/link-page/link-page.template";
import { GetDocumentPageQuery } from "~/link-page/queries/get-document-page/get-document-page.query";
import type { GetLinkPageResponseDto } from "~/link-page/queries/get-link-page/get-link-page.response.dto";

@QueryHandler(GetDocumentPageQuery)
@Injectable()
export class GetDocumentPageQueryHandler implements IQueryHandler<GetDocumentPageQuery> {
  readonly #template = new LinkPageTemplate();

  readonly #channels = new LinkPageChannels();

  public constructor(private readonly config: CoreConfigService) {}

  public execute({
    props,
  }: GetDocumentPageQuery): Promise<GetLinkPageResponseDto | null> {
    const link = {
      server: this.config.getPublicUrl(),
      taskId: props.taskId,
      path: props.path,
    };
    const links = this.#channels.links(this.config, (codec) =>
      codec.buildDoc(link),
    );
    return Promise.resolve(
      links === null
        ? null
        : this.#template.render({ kind: "document", ...links }),
    );
  }
}
