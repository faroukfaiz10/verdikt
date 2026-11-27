import { Query } from "@nestjs/cqrs";

import type { GetLinkPageResponseDto } from "~/link-page/queries/get-link-page/get-link-page.response.dto";

export interface GetDocumentPageProps {
  taskId: string;
  path: string;
}

export class GetDocumentPageQuery extends Query<GetLinkPageResponseDto | null> {
  public constructor(public readonly props: GetDocumentPageProps) {
    super();
  }
}
