import { SetMetadata } from "@nestjs/common";
import type { Access as RouteAccess } from "@repo/server-contract/access";

export const ACCESS_METADATA = "verdikt:access";

export const Access = (access: RouteAccess): MethodDecorator & ClassDecorator =>
  SetMetadata(ACCESS_METADATA, access);
