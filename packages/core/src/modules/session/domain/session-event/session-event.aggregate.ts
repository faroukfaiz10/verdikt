import { Entity } from "@repo/core/libs/ddd/entity.base";
import type { JsonValue } from "@repo/core/modules/session/domain/session-event/session-event.types";
import type { SessionStatus } from "@repo/core/modules/session/domain/session/session.types";

export interface SessionEventProps {
  sessionId: string;
  conversationId: string | null;
  n: number;
  event: string;
  status: SessionStatus;
  payload: JsonValue;
  payloadBytes: number;
}

export interface RecordSessionEventInput extends SessionEventProps {
  id: string;
  at: Date;
}

export class SessionEventAggregate extends Entity<SessionEventProps> {
  public static record(input: RecordSessionEventInput): SessionEventAggregate {
    return new SessionEventAggregate({
      id: input.id,
      props: {
        sessionId: input.sessionId,
        conversationId: input.conversationId,
        n: input.n,
        event: input.event,
        status: input.status,
        payload: input.payload,
        payloadBytes: input.payloadBytes,
      },
      createdAt: input.at,
      updatedAt: input.at,
    });
  }

  public get sessionId(): string {
    return this.props.sessionId;
  }

  public get conversationId(): string | null {
    return this.props.conversationId;
  }

  public get n(): number {
    return this.props.n;
  }

  public get event(): string {
    return this.props.event;
  }

  public get status(): SessionStatus {
    return this.props.status;
  }

  public get payload(): JsonValue {
    return this.props.payload;
  }

  public get payloadBytes(): number {
    return this.props.payloadBytes;
  }
}
