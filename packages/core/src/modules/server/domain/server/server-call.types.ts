import type { ServerAnswer } from "@repo/core/modules/server/adapters/server-api/server-api.port";
import type { ServerSession } from "@repo/core/modules/server/domain/server/server.types";
import type { Refusals } from "@repo/core/modules/server/domain/services/server-answer/server-answer.domain-service";

export interface OriginCall<Value, Refusal extends string> {
  origin: string;
  send: (origin: string) => Promise<ServerAnswer<Value, Refusal>>;
  refusals: Refusals<Value, Refusal>;
}

export interface ConnectInput {
  server: string;
  email: string;
  password: string;
}

export interface Turn {
  session: ServerSession;
  generation: number;
}
