import { ExceptionBase } from "@repo/core/libs/exceptions/exception.base";
import { EXCEPTION_CODES } from "@repo/core/libs/exceptions/exception.codes";

const {
  ARGUMENT_OUT_OF_RANGE,
  ARGUMENT_NOT_PROVIDED,
  ARGUMENT_INVALID,
  VERSIONED_JSON_INVALID,
  VERSIONED_JSON_FROM_NEWER_VERSION,
  GIT_MISSING,
  GIT_TOO_OLD,
  DATABASE_DISK_FULL,
} = EXCEPTION_CODES;

export class ArgumentOutOfRangeException extends ExceptionBase {
  public readonly code = ARGUMENT_OUT_OF_RANGE;
}

export class ArgumentNotProvidedException extends ExceptionBase {
  public readonly code = ARGUMENT_NOT_PROVIDED;
}

export class ArgumentInvalidException extends ExceptionBase {
  public readonly code = ARGUMENT_INVALID;
}

export class VersionedJsonException extends ExceptionBase {
  public readonly code = VERSIONED_JSON_INVALID;
}

export class VersionedJsonFromNewerVersionException extends ExceptionBase {
  public readonly code = VERSIONED_JSON_FROM_NEWER_VERSION;
}

export class GitMissingException extends ExceptionBase {
  public readonly code = GIT_MISSING;
}

export class GitTooOldException extends ExceptionBase {
  public readonly code = GIT_TOO_OLD;
}

export class DatabaseDiskFullException extends ExceptionBase {
  public readonly code = DATABASE_DISK_FULL;
}
