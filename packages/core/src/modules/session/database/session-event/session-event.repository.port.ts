import type { RepositoryPort } from "@repo/core/libs/ddd/repository.port";
import type { SessionEventAggregate } from "@repo/core/modules/session/domain/session-event/session-event.aggregate";

export const SESSION_EVENT_REPOSITORY = Symbol("SESSION_EVENT_REPOSITORY");

export interface SessionEventRepositoryPort extends RepositoryPort<SessionEventAggregate> {
  deleteBeyond(limit: number): Promise<void>;
}
