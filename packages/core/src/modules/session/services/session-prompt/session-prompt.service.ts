import { Inject, Injectable } from "@nestjs/common";
import {
  SESSION_REPOSITORY,
  type SessionRepositoryPort,
} from "@repo/core/modules/session/database/session/session.repository.port";

@Injectable()
export class SessionPromptService {
  public constructor(
    @Inject(SESSION_REPOSITORY)
    private readonly sessions: SessionRepositoryPort,
  ) {}

  public async firstPromptOf(taskId: string): Promise<string | null> {
    const sessions = await this.sessions.findEveryByTasks([taskId]);
    return sessions.at(-1)?.prompt ?? null;
  }
}
