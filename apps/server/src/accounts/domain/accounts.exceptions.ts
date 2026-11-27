import { ExceptionBase } from "@repo/core/libs/exceptions/exception.base";
import {
  SERVER_ERROR_CODES,
  deviceErrors,
  linkErrors,
  memberErrors,
} from "@repo/server-contract/errors";

export class LinkNotFoundException extends ExceptionBase {
  public readonly code = SERVER_ERROR_CODES.LINK_NOT_FOUND;

  public constructor() {
    super(linkErrors[SERVER_ERROR_CODES.LINK_NOT_FOUND].message);
  }
}

export class LinkUsedException extends ExceptionBase {
  public readonly code = SERVER_ERROR_CODES.LINK_USED;

  public constructor() {
    super(linkErrors[SERVER_ERROR_CODES.LINK_USED].message);
  }
}

export class LinkExpiredException extends ExceptionBase {
  public readonly code = SERVER_ERROR_CODES.LINK_EXPIRED;

  public constructor() {
    super(linkErrors[SERVER_ERROR_CODES.LINK_EXPIRED].message);
  }
}

export class MemberEmailTakenException extends ExceptionBase {
  public readonly code = SERVER_ERROR_CODES.MEMBER_EMAIL_TAKEN;

  public constructor() {
    super(memberErrors[SERVER_ERROR_CODES.MEMBER_EMAIL_TAKEN].message);
  }
}

export class MemberEmailRequiredException extends ExceptionBase {
  public readonly code = SERVER_ERROR_CODES.MEMBER_EMAIL_REQUIRED;

  public constructor() {
    super(memberErrors[SERVER_ERROR_CODES.MEMBER_EMAIL_REQUIRED].message);
  }
}

export class MemberNotFoundException extends ExceptionBase {
  public readonly code = SERVER_ERROR_CODES.MEMBER_NOT_FOUND;

  public constructor() {
    super(memberErrors[SERVER_ERROR_CODES.MEMBER_NOT_FOUND].message);
  }
}

export class MemberProtectedException extends ExceptionBase {
  public readonly code = SERVER_ERROR_CODES.MEMBER_PROTECTED;

  public constructor() {
    super(memberErrors[SERVER_ERROR_CODES.MEMBER_PROTECTED].message);
  }
}

export class DeviceNotFoundException extends ExceptionBase {
  public readonly code = SERVER_ERROR_CODES.DEVICE_NOT_FOUND;

  public constructor() {
    super(deviceErrors[SERVER_ERROR_CODES.DEVICE_NOT_FOUND].message);
  }
}
