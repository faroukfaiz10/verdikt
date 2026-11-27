import { Query } from "@nestjs/cqrs";

import type { GetAccountResponseDto } from "~/accounts/queries/get-account/get-account.response.dto";

export interface GetAccountProps {
  memberId: string;
  sessionId: string;
}

export class GetAccountQuery extends Query<GetAccountResponseDto> {
  public constructor(public readonly props: GetAccountProps) {
    super();
  }
}
