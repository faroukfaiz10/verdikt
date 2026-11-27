import type { CommandBus, QueryBus } from "@nestjs/cqrs";
import type { ResponseHeadersPluginContext } from "@orpc/server/plugins";

import type { AccessPolicy } from "~/access/access.policy";
import type { ViewerResolver } from "~/access/viewer";
import type { RateLimiter } from "~/rpc/rate-limiter";

export type AccessDecider = Pick<AccessPolicy, "decide">;

export interface MigrationGate {
  isMigrated(): boolean;
}

export type ServerContext = ResponseHeadersPluginContext & {
  queryBus: QueryBus;
  commandBus: CommandBus;
  migrations: MigrationGate;
  access: AccessDecider;
  viewers: ViewerResolver;
  rateLimiter: Pick<RateLimiter, "take">;
  headers: Headers;
  clientIp: string;
};
