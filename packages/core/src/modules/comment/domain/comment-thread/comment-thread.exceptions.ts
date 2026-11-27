import { ExceptionBase } from "@repo/core/libs/exceptions/exception.base";
import { EXCEPTION_CODES } from "@repo/core/libs/exceptions/exception.codes";

export class CommentThreadNotFoundException extends ExceptionBase {
  public readonly code = EXCEPTION_CODES.COMMENT_THREAD_NOT_FOUND;
}

export class CommentDocumentRefusedException extends ExceptionBase {
  public readonly code = EXCEPTION_CODES.COMMENT_DOCUMENT_REFUSED;
}

export class CommentNotFoundException extends ExceptionBase {
  public readonly code = EXCEPTION_CODES.COMMENT_NOT_FOUND;
}

export class CommentIdTakenException extends ExceptionBase {
  public readonly code = EXCEPTION_CODES.COMMENT_ID_TAKEN;
}

export class CommentNotTheAuthorException extends ExceptionBase {
  public readonly code = EXCEPTION_CODES.COMMENT_NOT_THE_AUTHOR;
}
