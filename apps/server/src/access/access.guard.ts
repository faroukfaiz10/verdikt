import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { Access as RouteAccess } from "@repo/server-contract/access";

import { AccessDeniedException } from "~/access/access-denied.exception";
import { ACCESS_METADATA } from "~/access/access.decorator";
import { AccessPolicy } from "~/access/access.policy";

@Injectable()
export class AccessGuard implements CanActivate {
  public constructor(
    private readonly reflector: Reflector,
    private readonly policy: AccessPolicy,
  ) {}

  public canActivate(context: ExecutionContext): boolean {
    const access =
      this.reflector.getAllAndOverride<RouteAccess | undefined>(
        ACCESS_METADATA,
        [context.getHandler(), context.getClass()],
      ) ?? null;
    const verdict = this.policy.decide(access, null);
    if (verdict !== "allowed") {
      throw new AccessDeniedException(verdict);
    }
    return true;
  }
}
