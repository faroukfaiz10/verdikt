import { Injectable } from "@nestjs/common";
import { type IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { GetSessionScreenQuery } from "@repo/core/modules/session/queries/get-session-screen/get-session-screen.query";
import type { GetSessionScreenResponseDto } from "@repo/core/modules/session/queries/get-session-screen/get-session-screen.response.dto";
import { SessionService } from "@repo/core/modules/session/session.service";

@QueryHandler(GetSessionScreenQuery)
@Injectable()
export class GetSessionScreenQueryHandler implements IQueryHandler<GetSessionScreenQuery> {
  public constructor(private readonly sessions: SessionService) {}

  public async execute({
    props,
  }: GetSessionScreenQuery): Promise<GetSessionScreenResponseDto | null> {
    const screen = await this.sessions.lastScreen(props.sessionId);
    return screen === null ? null : { screen };
  }
}
