import { Query } from "@nestjs/cqrs";
import type { GetSessionScreenResponseDto } from "@repo/core/modules/session/queries/get-session-screen/get-session-screen.response.dto";

export interface GetSessionScreenProps {
  sessionId: string;
}

export class GetSessionScreenQuery extends Query<GetSessionScreenResponseDto | null> {
  public constructor(public readonly props: GetSessionScreenProps) {
    super();
  }
}
