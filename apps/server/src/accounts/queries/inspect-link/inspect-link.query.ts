import { Query } from "@nestjs/cqrs";

import type { InspectLinkResponseDto } from "~/accounts/queries/inspect-link/inspect-link.response.dto";

export class InspectLinkQuery extends Query<InspectLinkResponseDto> {
  public constructor(public readonly token: string) {
    super();
  }
}
