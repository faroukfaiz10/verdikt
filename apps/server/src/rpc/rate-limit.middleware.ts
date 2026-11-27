import { os } from "@orpc/server";

import { RetryLater } from "~/access/retry-later";
import type { ServerContext } from "~/rpc/server.context";

export const LINK_RATE_LIMIT = { calls: 20, windowMs: 60_000 } as const;

export const rateLimitMiddleware = os
  .$context<Pick<ServerContext, "rateLimiter" | "clientIp" | "resHeaders">>()
  .middleware(({ context, next }) => {
    const retryAfterSeconds = context.rateLimiter.take(context.clientIp);
    if (retryAfterSeconds !== null) {
      const refusal = RetryLater.rateLimited(retryAfterSeconds);
      context.resHeaders?.set("Retry-After", RetryLater.headerOf(refusal));
      throw refusal;
    }
    return next();
  });
