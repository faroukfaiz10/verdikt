import { Injectable } from "@nestjs/common";
import type { Access, Permission } from "@repo/server-contract/access";
import { SERVER_ERROR_CODES, commonErrors } from "@repo/server-contract/errors";

export const ACCESS_DENIALS = {
  unauthorized: {
    code: SERVER_ERROR_CODES.AUTH_UNAUTHORIZED,
    ...commonErrors[SERVER_ERROR_CODES.AUTH_UNAUTHORIZED],
  },
  forbidden: {
    code: SERVER_ERROR_CODES.AUTH_FORBIDDEN,
    ...commonErrors[SERVER_ERROR_CODES.AUTH_FORBIDDEN],
  },
} as const;

export type AccessDenial = keyof typeof ACCESS_DENIALS;

export type AccessVerdict = "allowed" | AccessDenial;

export interface AccessViewer {
  permissions: readonly Permission[];
}

@Injectable()
export class AccessPolicy {
  public decide(
    access: Access | null,
    viewer: AccessViewer | null,
  ): AccessVerdict {
    if (access === "public") {
      return "allowed";
    }
    if (viewer === null) {
      return "unauthorized";
    }
    if (access === "member") {
      return "allowed";
    }
    if (access === null) {
      return "forbidden";
    }
    return viewer.permissions.includes(access.permission)
      ? "allowed"
      : "forbidden";
  }
}
