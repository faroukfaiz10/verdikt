import { ExceptionBase } from "@repo/core/libs/exceptions/exception.base";
import { EXCEPTION_CODES } from "@repo/core/libs/exceptions/exception.codes";

export class ExportFailedException extends ExceptionBase {
  public readonly code = EXCEPTION_CODES.EXPORT_FAILED;
}

export class ExportNotFoundException extends ExceptionBase {
  public readonly code = EXCEPTION_CODES.EXPORT_NOT_FOUND;
}
