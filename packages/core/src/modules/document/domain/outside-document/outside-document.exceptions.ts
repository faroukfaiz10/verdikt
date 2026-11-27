import { ExceptionBase } from "@repo/core/libs/exceptions/exception.base";
import { EXCEPTION_CODES } from "@repo/core/libs/exceptions/exception.codes";

export class DocumentKindRefusedException extends ExceptionBase {
  public readonly code = EXCEPTION_CODES.DOCUMENT_KIND_REFUSED;
}

export class DocumentNotInTaskException extends ExceptionBase {
  public readonly code = EXCEPTION_CODES.DOCUMENT_NOT_IN_TASK;
}
