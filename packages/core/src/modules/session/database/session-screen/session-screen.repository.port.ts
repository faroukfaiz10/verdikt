import type { RepositoryPort } from "@repo/core/libs/ddd/repository.port";
import type { SessionScreenAggregate } from "@repo/core/modules/session/domain/session-screen/session-screen.aggregate";

export const SESSION_SCREEN_REPOSITORY = Symbol("SESSION_SCREEN_REPOSITORY");

export interface SessionScreenRepositoryPort extends RepositoryPort<SessionScreenAggregate> {
  deleteByTask(taskId: string): Promise<void>;
}
