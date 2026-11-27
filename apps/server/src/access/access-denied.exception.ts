import { HttpException } from "@nestjs/common";
import type { ServerErrorCode } from "@repo/server-contract/errors";

import { ACCESS_DENIALS, type AccessDenial } from "~/access/access.policy";

export class AccessDeniedException extends HttpException {
  public readonly code: ServerErrorCode;

  public constructor(denial: AccessDenial) {
    const { code, status, message } = ACCESS_DENIALS[denial];
    super(message, status);
    this.code = code;
  }
}
