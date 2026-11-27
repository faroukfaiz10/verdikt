import { ExceptionBase } from "@repo/core/libs/exceptions/exception.base";
import { EXCEPTION_CODES } from "@repo/core/libs/exceptions/exception.codes";

export class MemberDocumentUnavailableException extends ExceptionBase {
  public readonly code = EXCEPTION_CODES.TEAM_DOCUMENT_UNAVAILABLE;
}

export class MemberDocumentMismatchException extends ExceptionBase {
  public readonly code = EXCEPTION_CODES.TEAM_DOCUMENT_UNAVAILABLE;
}
