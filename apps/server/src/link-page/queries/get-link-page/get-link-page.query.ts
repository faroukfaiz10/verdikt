import { Query } from "@nestjs/cqrs";

import type { AccessLinkPageKind } from "~/link-page/link-page.template";
import type { GetLinkPageResponseDto } from "~/link-page/queries/get-link-page/get-link-page.response.dto";

export interface GetLinkPageProps {
  kind: AccessLinkPageKind;
  token: string;
}

export class GetLinkPageQuery extends Query<GetLinkPageResponseDto | null> {
  public constructor(public readonly props: GetLinkPageProps) {
    super();
  }
}
